/**
 * Portal sync: Playwright sync window (main flow), or the student's own tab via the extension/bookmark.
 *
 * 1. The student clicks Sync on the Attendance or Academics page; that opens a
 *    short-lived sync session for that type (start).
 * 2. In their normal browser, already logged in to ESPro / Knowledge Pro, they
 *    click the "Send to Mentor-Mentee" bookmark. It reads the tables on that
 *    tab and hands them to the app's receiver page, which posts them here
 *    (ingest). No automated browser is launched and the portal password never
 *    reaches this app.
 * 3. The student reviews the preview and confirms (commit). Only then are the
 *    existing attendance / academics save functions called.
 */
import crypto from "node:crypto";

import hodPrisma from "../../../config/prisma.hod.js";
import ApiError from "../../../utils/ApiError.js";
import { saveSemesterAttendance } from "../attendance/services/attendance.service.js";
import academicService from "../academics/services/academic.service.js";
import {
  buildAcademicSubjects,
  extractAttendanceGroups,
  extractMarksGroups,
  textContainsRegisterNumber,
} from "./portalSync.parsers.js";

export const SYNC_TYPES = {
  attendance: {
    label: "ESPro",
    url: () => process.env.PORTAL_SYNC_ESPRO_URL || "https://cue.christuniversity.in/main/home",
  },
  academics: {
    label: "Knowledge Pro",
    url: () =>
      process.env.PORTAL_SYNC_KP_URL ||
      "https://kp.christuniversity.in/KnowledgePro/StudentLogin.do",
  },
};

/** Data is only accepted from pages on these hosts (and their subdomains). */
const allowedHosts = () =>
  (process.env.PORTAL_SYNC_ALLOWED_HOSTS || "christuniversity.in")
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);

export const isAllowedPortalUrl = (url) => {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return false;
  const host = parsed.hostname.toLowerCase();
  return allowedHosts().some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
};

const SESSION_TTL_MS = 15 * 60 * 1000;
const CAPTURE_EVERY_MS = 2000;

// Size caps for what a page may send (the parsers only need tables + a little text).
const LIMITS = { snapshots: 12, tables: 60, rows: 300, cells: 40, cellChars: 300, contextChars: 400, textChars: 20000 };

/** userId -> session (one sync per student at a time) */
const sessions = new Map();

const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8 };

const parseCurrentSemester = (value) => {
  if (value === null || value === undefined) return null;
  const text = String(value).trim().toUpperCase().replace(/^SEMESTER\s*/, "");
  const number = /^\d+$/.test(text) ? Number(text) : ROMAN[text];
  return number >= 1 && number <= 8 ? number : null;
};

export const isPortalSyncEnabled = () =>
  String(process.env.PORTAL_SYNC_ENABLED || "true").toLowerCase() !== "false";

const identityRequired = () =>
  // Off by default: the student logs in to the portal themselves. Set
  // PORTAL_SYNC_REQUIRE_IDENTITY=true to require the register number on a synced page.
  String(process.env.PORTAL_SYNC_REQUIRE_IDENTITY || "false").toLowerCase() === "true";

const assertType = (type) => {
  if (!SYNC_TYPES[type]) throw new ApiError(400, "Sync type must be attendance or academics.");
};

const getStudent = async (userId) => {
  const student = await hodPrisma.students.findUnique({
    where: { userAccountId: userId },
    select: { id: true, registerNumber: true, semester: true },
  });
  if (!student) throw new ApiError(404, "Student profile not found");

  const currentSemester = parseCurrentSemester(student.semester);
  if (currentSemester === null) {
    throw new ApiError(409, "Student semester is not assigned. Contact the administrator.");
  }
  return { ...student, currentSemester };
};

const activeSession = (userId) => {
  const session = sessions.get(userId);
  if (session && Date.now() - session.startedAt > SESSION_TTL_MS) {
    endSession(userId);
    return null;
  }
  return session || null;
};

/* ==========================================================
   SYNC BROWSER (Playwright)
   Opens a visible browser window on this computer at the portal's
   login page. The student logs in there themselves; while the window
   is open we read the tables of each portal page they open.
   The window can only go to portal hosts, never types/clicks itself,
   and uses a fresh private profile that is thrown away afterwards.
========================================================== */

async function launchBrowser() {
  let chromium;
  try {
    ({ chromium } = await import("playwright-core"));
  } catch {
    throw new ApiError(503, "The sync browser is not installed on this server (playwright-core missing).");
  }

  // The student's installed Chrome first, then Edge, then Playwright's own Chromium.
  const attempts = [{ channel: "chrome" }, { channel: "msedge" }, {}];
  let lastError;
  for (const options of attempts) {
    try {
      return await chromium.launch({ headless: false, ...options });
    } catch (error) {
      lastError = error;
    }
  }
  console.error("[Portal sync] Could not launch a browser:", lastError?.message);
  throw new ApiError(503, "Could not open a browser window on this computer. Install Chrome or Edge.");
}

/** Runs inside every portal page/frame: visible text + every innermost table. */
function snapshotInPage() {
  const clean = (value) => String(value || "").replace(/\s+/g, " ").trim();
  const tables = Array.from(document.querySelectorAll("table"))
    .filter((table) => !table.querySelector("table"))
    .map((table) => {
      let context;
      try {
        const range = document.createRange();
        range.setStart(document.body, 0);
        range.setEndBefore(table);
        context = clean(range.toString()).slice(-400);
      } catch {
        context = "";
      }
      const rows = Array.from(table.rows)
        .map((tr) => Array.from(tr.cells).map((cell) => clean(cell.innerText || cell.textContent)))
        .filter((row) => row.some(Boolean));
      return { context, rows };
    })
    .filter((table) => table.rows.length > 1);

  return {
    title: document.title || "",
    text: clean(document.body ? document.body.innerText : "").slice(0, 20000),
    tables,
  };
}

async function captureFromBrowser(session) {
  if (!session.context || session.capturing) return;
  session.capturing = true;
  try {
    for (const page of session.context.pages()) {
      for (const frame of page.frames()) {
        const url = frame.url();
        if (!isAllowedPortalUrl(url)) continue; // only read portal pages
        let snapshot;
        try {
          snapshot = await frame.evaluate(snapshotInPage);
        } catch {
          continue; // navigating or detached
        }
        const key = JSON.stringify([snapshot.tables, snapshot.text.slice(0, 2000)]);
        if (session.seen.get(url) === key) continue; // unchanged since last read
        session.seen.set(url, key);
        ingestIntoSession(session, url, [snapshot]);
      }
    }
  } finally {
    session.capturing = false;
  }
}

async function closeBrowser(session) {
  clearInterval(session.poller);
  session.poller = null;
  const browser = session.browser;
  session.browser = null;
  session.context = null;
  if (browser) {
    try {
      await browser.close();
    } catch {
      /* already closed */
    }
  }
}

function endSession(userId) {
  const session = sessions.get(userId);
  if (!session) return;
  sessions.delete(userId);
  closeBrowser(session).catch(() => {});
}

/* ==========================================================
   SANITISE INCOMING SNAPSHOTS
========================================================== */

const str = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

const sanitiseSnapshot = (raw) => ({
  url: str(raw?.url, 2000),
  title: str(raw?.title, 300),
  text: str(raw?.text, LIMITS.textChars),
  tables: (Array.isArray(raw?.tables) ? raw.tables : []).slice(0, LIMITS.tables).map((table) => ({
    context: str(table?.context, LIMITS.contextChars),
    rows: (Array.isArray(table?.rows) ? table.rows : [])
      .slice(0, LIMITS.rows)
      .map((row) => (Array.isArray(row) ? row : []).slice(0, LIMITS.cells).map((cell) => str(cell, LIMITS.cellChars))),
  })),
});

function storeGroup(map, group) {
  const key = group.detectedSemester ? `sem-${group.detectedSemester}` : "unknown";
  map.set(key, { key, ...group, capturedAt: new Date().toISOString() });
}

/* ==========================================================
   PREVIEW
========================================================== */

const allowedSemesters = (session) => {
  // Attendance and academics: completed semesters only. The current semester is
  // never synced (it is still in progress and is locked in the app).
  const last = session.currentSemester - 1;
  return Array.from({ length: Math.max(0, last) }, (_, i) => i + 1);
};

const ciaRowsFor = (session, detectedSemester) => {
  const exact = detectedSemester ? session.cia.get(`sem-${detectedSemester}`) : null;
  if (exact) return exact.rows;
  return session.cia.get("unknown")?.rows || [];
};

function buildPreview(session) {
  const allowed = allowedSemesters(session);

  const groups = [...session.groups.values()].map((group) => {
    const suggested = allowed.includes(group.detectedSemester) ? group.detectedSemester : null;
    const isCurrentSemester = group.detectedSemester === session.currentSemester;

    if (session.type === "attendance") {
      return {
        key: group.key,
        detectedSemester: group.detectedSemester,
        isCurrentSemester,
        suggestedSemester: suggested,
        capturedAt: group.capturedAt,
        subjects: group.rows,
      };
    }

    const subjects = buildAcademicSubjects(group.rows, ciaRowsFor(session, group.detectedSemester));
    return {
      key: group.key,
      detectedSemester: group.detectedSemester,
      isCurrentSemester,
      suggestedSemester: suggested,
      capturedAt: group.capturedAt,
      subjects,
      ciaMatchedCount: subjects.filter((s) => s.ciaMatched).length,
    };
  });

  return {
    type: session.type,
    portal: SYNC_TYPES[session.type].label,
    portalUrl: SYNC_TYPES[session.type].url(),
    status: session.status,
    pagesReceived: session.pagesReceived,
    lastPage: session.lastPage,
    browserOpen: Boolean(session.browser),
    syncBrowserAvailable: isSyncBrowserEnabled(),
    identityVerified: session.identityVerified,
    identityRequired: identityRequired(),
    currentSemester: session.currentSemester,
    allowedSemesters: allowed,
    ciaTablesSeen: session.cia.size,
    groups,
    expiresAt: new Date(session.startedAt + SESSION_TTL_MS).toISOString(),
    ...(process.env.NODE_ENV !== "production" ? { debug: session.debug } : {}),
  };
}

/* ==========================================================
   PUBLIC API
========================================================== */

// Marks (Knowledge Pro CIA + final marks card) sync is paused for now; only
// attendance sync is offered. Set PORTAL_SYNC_MARKS_ENABLED=true to turn it back on.
const isMarksSyncEnabled = () =>
  String(process.env.PORTAL_SYNC_MARKS_ENABLED || "false").toLowerCase() === "true";

export async function startSync(userId, type) {
  assertType(type);
  if (!isPortalSyncEnabled()) throw new ApiError(403, "Portal sync is turned off on this server.");
  if (type === "academics" && !isMarksSyncEnabled()) {
    throw new ApiError(403, "Marks sync is not available yet. Only attendance can be synced for now.");
  }

  const student = await getStudent(userId);
  if (student.currentSemester <= 1) {
    throw new ApiError(409, "There are no completed semesters to sync yet.");
  }

  const session = {
    id: crypto.randomUUID(),
    type,
    status: "waiting",
    startedAt: Date.now(),
    registerNumber: student.registerNumber,
    currentSemester: student.currentSemester,
    identityVerified: false,
    pagesReceived: 0,
    lastPage: null,
    groups: new Map(),
    cia: new Map(),
    seen: new Map(),
    debug: [],
    browser: null,
    context: null,
    poller: null,
    capturing: false,
  };
  endSession(userId); // replaces any earlier sync (and its window) for this student
  sessions.set(userId, session);

  return { ...buildPreview(session), enabled: true };
}

/**
 * Opens the sync browser window at the portal login page for the student's
 * active sync, and starts reading portal pages as they open them.
 */
// The Playwright sync window opens on the machine running the backend. On the
// live server nobody can see it, so it is off in production unless explicitly
// enabled with PORTAL_SYNC_BROWSER_ENABLED=true.
export const isSyncBrowserEnabled = () => {
  const flag = String(process.env.PORTAL_SYNC_BROWSER_ENABLED || "").toLowerCase();
  if (flag === "true") return true;
  if (flag === "false") return false;
  return process.env.NODE_ENV !== "production";
};

export async function openSyncBrowser(userId, type) {
  assertType(type);
  if (!isSyncBrowserEnabled()) {
    throw new ApiError(403, "The separate sync window is not available on this server. Use the Portal Sync extension.");
  }
  const session = activeSession(userId);
  if (!session || session.type !== type) throw new ApiError(409, "Click Sync again to start a new sync.");

  if (session.browser) {
    const [page] = session.context.pages();
    await page?.bringToFront().catch(() => {});
    return { ...buildPreview(session), enabled: true };
  }

  const browser = await launchBrowser();
  if (sessions.get(userId) !== session) {
    await browser.close().catch(() => {});
    throw new ApiError(409, "This sync was replaced. Click Sync again.");
  }
  session.browser = browser;
  session.context = await browser.newContext({ viewport: null, acceptDownloads: false });

  // The window itself may only show portal pages. Embedded frames (such as the
  // portal's own verification challenge, which the student completes) load normally.
  await session.context.route("**/*", (route) => {
    const request = route.request();
    let isTopLevel;
    try {
      isTopLevel = request.isNavigationRequest() && request.frame() === request.frame().page().mainFrame();
    } catch {
      isTopLevel = false;
    }
    if (isTopLevel && !isAllowedPortalUrl(request.url())) {
      console.warn("[Portal sync] blocked page outside the portal:", new URL(request.url()).hostname);
      return route.abort("blockedbyclient");
    }
    return route.continue();
  });

  browser.on("disconnected", () => {
    clearInterval(session.poller);
    session.poller = null;
    session.browser = null;
    session.context = null;
  });

  const page = await session.context.newPage();
  await page.goto(SYNC_TYPES[type].url(), { waitUntil: "domcontentloaded", timeout: 45000 }).catch(() => {});
  await page.bringToFront().catch(() => {});

  session.poller = setInterval(() => {
    captureFromBrowser(session).catch((error) => console.warn("[Portal sync] read failed:", error?.message));
  }, CAPTURE_EVERY_MS);

  return { ...buildPreview(session), enabled: true };
}

/** Parses portal page snapshots into the session (shared by browser, extension and bookmark). */
function ingestIntoSession(session, pageUrl, rawSnapshots) {
  const snapshots = rawSnapshots.slice(0, LIMITS.snapshots).map(sanitiseSnapshot);

  let tablesFound = 0;
  for (const snapshot of snapshots) {
    if (!session.identityVerified && textContainsRegisterNumber(snapshot.text, session.registerNumber)) {
      session.identityVerified = true;
    }

    if (session.type === "attendance") {
      for (const group of extractAttendanceGroups(snapshot)) {
        storeGroup(session.groups, group);
        tablesFound += 1;
      }
    } else {
      const { marksCards, cia } = extractMarksGroups(snapshot);
      marksCards.forEach((group) => storeGroup(session.groups, group));
      cia.forEach((group) => storeGroup(session.cia, group));
      tablesFound += marksCards.length + cia.length;
    }
  }

  session.pagesReceived += 1;
  session.lastPage = { url: new URL(pageUrl).host + new URL(pageUrl).pathname, tablesFound, at: new Date().toISOString() };

  // Local troubleshooting only: a short outline of the last pages, so the
  // parsers can be matched to the portal's real layout. Never in production.
  if (process.env.NODE_ENV !== "production") {
    for (const snapshot of snapshots) {
      const at = snapshot.text.search(/attendance|attended|classes/i);
      session.debug.push({
        url: new URL(pageUrl).host + new URL(pageUrl).pathname + new URL(pageUrl).hash,
        title: snapshot.title,
        tables: snapshot.tables.slice(0, 8).map((table) => ({
          rowCount: table.rows.length,
          firstRows: table.rows.slice(0, 3),
          context: table.context.slice(-120),
        })),
        textNearAttendance: at >= 0 ? snapshot.text.slice(Math.max(0, at - 100), at + 900) : "",
        textStart: snapshot.text.slice(0, 300),
      });
    }
    session.debug = session.debug.slice(-6);
  }

  return {
    type: session.type,
    portal: SYNC_TYPES[session.type].label,
    tablesFound,
    identityVerified: session.identityVerified,
  };
}

/**
 * Called with what the extension or bookmark read from the student's own
 * portal tab. Goes into the student's active sync (attendance OR academics).
 */
export async function ingestSnapshot(userId, body) {
  const session = activeSession(userId);
  if (!session) {
    throw new ApiError(409, "Click Sync on the Attendance or Academics page first.");
  }

  const pageUrl = str(body?.url, 2000);
  if (!isAllowedPortalUrl(pageUrl)) {
    throw new ApiError(400, "Only ESPro or Knowledge Pro pages (christuniversity.in) can be synced.");
  }

  return ingestIntoSession(session, pageUrl, Array.isArray(body?.snapshots) ? body.snapshots : []);
}

export async function getSyncStatus(userId, type) {
  assertType(type);
  const session = activeSession(userId);
  if (!session || session.type !== type) {
    return { type, status: "idle", enabled: isPortalSyncEnabled(), groups: [] };
  }
  return { ...buildPreview(session), enabled: true };
}

export async function cancelSync(userId, type) {
  assertType(type);
  const session = sessions.get(userId);
  if (session && session.type === type) endSession(userId);
  return { type, status: "idle" };
}

/**
 * body.selections: [{ key, semester }]. Only the chosen groups are saved, each
 * into a semester the student is allowed to fill, at most one group per semester.
 */
export async function commitSync(userId, type, body) {
  assertType(type);
  const session = activeSession(userId);
  if (!session || session.type !== type) {
    throw new ApiError(404, "No sync in progress. Click Sync again.");
  }

  if (identityRequired() && !session.identityVerified) {
    throw new ApiError(
      403,
      `Your register number (${session.registerNumber}) was not found on the ${SYNC_TYPES[type].label} pages you sent. Open a page that shows it (e.g. your profile or results), click the bookmark there, then save again.`,
    );
  }

  const selections = Array.isArray(body?.selections) ? body.selections : [];
  if (!selections.length) throw new ApiError(400, "Choose at least one semester to save.");

  const allowed = allowedSemesters(session);
  const usedSemesters = new Set();
  const plan = selections.map((selection) => {
    const group = session.groups.get(String(selection?.key));
    if (!group) throw new ApiError(400, "That captured table is no longer available. Sync again.");
    if (group.detectedSemester === session.currentSemester) {
      throw new ApiError(400, `That table is from your current semester (${session.currentSemester}), which is not synced.`);
    }

    const semester = Number(selection?.semester);
    if (!allowed.includes(semester)) {
      throw new ApiError(
        400,
        `Only completed semesters can be synced (Semester 1 to ${session.currentSemester - 1}). Semester ${session.currentSemester} is the current semester and is not synced.`,
      );
    }
    if (usedSemesters.has(semester)) throw new ApiError(400, `Semester ${semester} was chosen twice.`);
    usedSemesters.add(semester);
    return { group, semester };
  });

  const saved = [];
  for (const { group, semester } of plan) {
    if (type === "attendance") {
      const subjects = group.rows.map((row) => ({
        subjectName: row.subjectName,
        courseCode: row.courseCode,
        classesHeld: row.classesHeld,
        classesAttended: Math.min(row.classesAttended, row.classesHeld),
      }));
      await saveSemesterAttendance(userId, semester, subjects);
      saved.push({ semester, subjects: subjects.length });
    } else {
      const subjects = buildAcademicSubjects(group.rows, ciaRowsFor(session, group.detectedSemester))
        .map(({ ciaMatched, ...subject }) => subject);
      await academicService.saveSemester(userId, { semesterNumber: semester, subjects });
      saved.push({ semester, subjects: subjects.length });
    }
  }

  endSession(userId);
  return { type, status: "saved", saved };
}
