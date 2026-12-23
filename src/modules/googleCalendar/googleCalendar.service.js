import { createHash } from "node:crypto";
import jwt from "jsonwebtoken";

import prisma from "../../config/prisma.hod.js";
import ApiError from "../../utils/ApiError.js";
import * as google from "./googleApi.js";

const CALENDAR_NAME = "Mentor-Mentee Meetings";
const REMINDER_MINUTES = [60, 10];
const RETRY_INTERVAL_MS = 5 * 60 * 1000;
const STATE_PURPOSE = "google-calendar";

const connections = prisma.google_calendar_connections;

/* ==========================================================
   MEETINGS -> EVENTS
========================================================== */

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

// Agenda and description stay in the portal; only what a reminder needs is sent.
const toEvent = (key, meeting, withWhom) => {
  const link = meeting.mode === "ONLINE" ? meeting.meetingLink : null;
  const event = {
    // Hex is valid in Google's event id alphabet (a-v, 0-9).
    id: sha256(key),
    status: "confirmed",
    summary: `${meeting.title} (${withWhom})`,
    location: link || meeting.venue || "",
    description: [
      link ? `Join: ${link}` : null,
      "Scheduled in the Mentor-Mentee Portal. Changes made here are not sent back to the portal.",
    ]
      .filter(Boolean)
      .join("\n"),
    start: { dateTime: meeting.startAt.toISOString() },
    end: { dateTime: meeting.endAt.toISOString() },
    reminders: {
      useDefault: false,
      overrides: REMINDER_MINUTES.map((minutes) => ({ method: "popup", minutes })),
    },
  };

  return {
    ...event,
    extendedProperties: { private: { hash: sha256(JSON.stringify(event)) } },
  };
};

export const buildEvents = (meetings, role) => {
  if (role !== "MENTOR") {
    return meetings.map((meeting) =>
      toEvent(meeting.id, meeting, `with ${meeting.teachers.fullName}`),
    );
  }

  // A group meeting is stored once per student; the mentor needs it once.
  const entries = new Map();
  for (const meeting of meetings) {
    const key = meeting.groupId
      ? `${meeting.groupId}:${meeting.startAt.toISOString()}`
      : meeting.id;
    if (!entries.has(key)) entries.set(key, []);
    entries.get(key).push(meeting);
  }

  return [...entries].map(([key, members]) =>
    toEvent(
      key,
      members[0],
      members[0].groupId
        ? `group of ${members.length}`
        : `with ${members[0].students.fullName}`,
    ),
  );
};

const upcomingMeetings = (user, now) =>
  prisma.mentor_meetings.findMany({
    where: {
      endAt: { gt: now },
      status: { not: "CANCELLED" },
      ...(user.role === "MENTOR"
        ? { teachers: { userAccountId: user.id } }
        : { students: { userAccountId: user.id } }),
    },
    select: {
      id: true,
      groupId: true,
      title: true,
      mode: true,
      venue: true,
      meetingLink: true,
      startAt: true,
      endAt: true,
      teachers: { select: { fullName: true } },
      students: { select: { fullName: true } },
    },
    orderBy: [{ startAt: "asc" }, { id: "asc" }],
  });

/* ==========================================================
   SYNC ONE PERSON
   Compares the portal's upcoming meetings with the portal's
   calendar in Google and corrects the difference.
========================================================== */

const setConnection = (userAccountId, data) =>
  // updateMany: the person may have disconnected in the meantime.
  connections.updateMany({
    where: { userAccountId },
    data: { ...data, updatedAt: new Date() },
  });

const runSync = async (connection, restoreDeleted) => {
  const { userAccountId, user_accounts: user } = connection;
  const now = new Date();
  const accessToken = await google.refreshAccessToken(
    google.decryptToken(connection.refreshTokenEnc),
  );

  let { calendarId } = connection;
  if (!calendarId) {
    const calendar = await google.createCalendar(accessToken, {
      summary: CALENDAR_NAME,
      timeZone: "Asia/Kolkata",
    });
    calendarId = calendar.id;
    await setConnection(userAccountId, { calendarId });
  }

  const wanted = buildEvents(await upcomingMeetings(user, now), user.role);
  const existing = new Map(
    (await google.listUpcomingEvents(accessToken, calendarId, now)).map((event) => [event.id, event]),
  );

  for (const event of wanted) {
    const current = existing.get(event.id);
    existing.delete(event.id);

    const hash = current?.extendedProperties?.private?.hash;
    const unchanged = hash === event.extendedProperties.private.hash;
    if (current?.status === "cancelled") {
      // Deleted by the person in Google. Background syncs leave it out until
      // the meeting changes; asking for a sync brings it back.
      if (!restoreDeleted && (unchanged || !hash)) continue;
    } else if (unchanged) continue;

    await google.putEvent(accessToken, calendarId, event, Boolean(current));
  }

  for (const event of existing.values()) {
    if (event.status !== "cancelled") {
      await google.deleteEvent(accessToken, calendarId, event.id);
    }
  }
};

const syncOnce = async (userAccountId, restoreDeleted) => {
  const connection = await connections.findUnique({
    where: { userAccountId },
    include: { user_accounts: { select: { id: true, role: true } } },
  });

  if (!connection || connection.status !== "ACTIVE") return;

  try {
    await runSync(connection, restoreDeleted);
    await setConnection(userAccountId, { syncPending: false, lastSyncedAt: new Date() });
  } catch (error) {
    if (error.reason === "invalid_grant") {
      await setConnection(userAccountId, { status: "RECONNECT", syncPending: false });
    } else if ([404, 410].includes(error.status)) {
      await setConnection(userAccountId, {
        status: "CALENDAR_DELETED",
        calendarId: null,
        syncPending: false,
      });
    } else {
      // Left pending, so the retry timer picks it up.
      await setConnection(userAccountId, { syncPending: true });
      console.error("[Google Calendar] Sync failed, will retry:", error.message);
    }
  }
};

const running = new Map();

// One sync at a time per person; a change during a sync runs it once more.
const syncUser = (userAccountId, { restoreDeleted = false } = {}) => {
  const current = running.get(userAccountId);
  if (current) {
    current.again = true;
    current.restoreDeleted ||= restoreDeleted;
    return current.promise;
  }

  const entry = { again: false, restoreDeleted };
  running.set(userAccountId, entry);
  entry.promise = (async () => {
    try {
      do {
        const restore = entry.restoreDeleted;
        entry.again = false;
        entry.restoreDeleted = false;
        await syncOnce(userAccountId, restore);
      } while (entry.again);
    } finally {
      running.delete(userAccountId);
    }
  })();

  return entry.promise;
};

/* ==========================================================
   BACKGROUND TRIGGERS
========================================================== */

export const syncMentorMeetings = async (mentorAccountId) => {
  const people = await connections.findMany({
    where: {
      status: "ACTIVE",
      user_accounts: {
        OR: [
          { id: mentorAccountId },
          // Assigned students too: a meeting can be moved from one to another.
          { students: { is: { mentor_meetings: { some: { teachers: { userAccountId: mentorAccountId } } } } } },
          { students: { is: { mentor_assignments: { some: { teachers: { userAccountId: mentorAccountId } } } } } },
        ],
      },
    },
    select: { userAccountId: true },
  });
  const ids = people.map((person) => person.userAccountId);

  await connections.updateMany({
    where: { userAccountId: { in: ids } },
    data: { syncPending: true },
  });

  for (const id of ids) await syncUser(id);
};

// Runs after the response, so Google can never delay or fail a meeting change.
export const syncAfterMeetingChange = (req, res, next) => {
  if (google.isConfigured()) {
    res.once("finish", () => {
      if (res.statusCode >= 300) return;
      syncMentorMeetings(req.user.id).catch((error) =>
        console.error("[Google Calendar] Could not start the sync:", error.message),
      );
    });
  }
  next();
};

export const startRetryTimer = () => {
  if (!google.isConfigured()) return;

  let busy = false;
  setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      const pending = await connections.findMany({
        where: { status: "ACTIVE", syncPending: true },
        select: { userAccountId: true },
        orderBy: { updatedAt: "asc" },
        take: 50,
      });
      for (const { userAccountId } of pending) await syncUser(userAccountId);
    } catch (error) {
      console.error("[Google Calendar] Retry failed:", error.message);
    } finally {
      busy = false;
    }
  }, RETRY_INTERVAL_MS).unref();
};

/* ==========================================================
   API
========================================================== */

const ensureConfigured = () => {
  if (!google.isConfigured()) {
    throw new ApiError(503, "Google Calendar sync is not set up on this server.");
  }
};

export const getStatus = async (user) => {
  if (!google.isConfigured()) return { available: false, connected: false };

  const connection = await connections.findUnique({
    where: { userAccountId: user.id },
    select: { googleEmail: true, status: true, syncPending: true, lastSyncedAt: true },
  });

  return { available: true, connected: Boolean(connection), ...connection };
};

export const startConnect = (user, origin) => {
  ensureConfigured();

  const sites = (process.env.CLIENT_URL || "")
    .split(",")
    .map((value) => value.trim().replace(/\/+$/, ""))
    .filter(Boolean);
  // Come back to the address the person is using: the login cookie is per host.
  const site = sites.includes(origin) ? origin : sites[0];
  const redirectUri = `${site}/google-calendar`;

  const state = jwt.sign({ purpose: STATE_PURPOSE, redirectUri }, process.env.JWT_SECRET, {
    subject: user.id,
    expiresIn: "10m",
  });

  return { url: google.buildAuthUrl({ redirectUri, state }) };
};

const removeFromGoogle = async (connection) => {
  try {
    const refreshToken = google.decryptToken(connection.refreshTokenEnc);
    if (connection.calendarId) {
      await google.deleteCalendar(
        await google.refreshAccessToken(refreshToken),
        connection.calendarId,
      );
    }
    // Revoking ends access for the whole Google account, so keep it while
    // another portal account uses the same one.
    const others = await connections.count({
      where: {
        googleEmail: connection.googleEmail,
        userAccountId: { not: connection.userAccountId },
      },
    });
    if (!others) await google.revokeToken(refreshToken);
  } catch (error) {
    console.error("[Google Calendar] Clean-up in Google failed:", error.message);
  }
};

export const finishConnect = async (user, { code, state } = {}) => {
  ensureConfigured();

  let request;
  try {
    request = jwt.verify(String(state), process.env.JWT_SECRET);
  } catch {
    request = null;
  }
  if (!code || request?.purpose !== STATE_PURPOSE || request.sub !== user.id) {
    throw new ApiError(400, "This Google sign-in has expired. Please click Sync with Google Calendar again.");
  }

  let result;
  try {
    result = await google.exchangeCode({ code: String(code), redirectUri: request.redirectUri });
  } catch (error) {
    console.error("[Google Calendar] Sign-in failed:", error.message);
    throw new ApiError(502, "Google did not complete the sign-in. Please try again.");
  }
  if (!result.calendarAllowed || !result.refreshToken) {
    throw new ApiError(400, "Calendar access was not allowed. Please try again and tick the calendar permission.");
  }

  await running.get(user.id)?.promise;
  const previous = await connections.findUnique({ where: { userAccountId: user.id } });
  const sameAccount = previous?.googleEmail === result.email;
  if (previous && !sameAccount) await removeFromGoogle(previous);

  const data = {
    googleEmail: result.email,
    refreshTokenEnc: google.encryptToken(result.refreshToken),
    calendarId: sameAccount ? previous.calendarId : null,
    status: "ACTIVE",
    syncPending: true,
    updatedAt: new Date(),
  };
  await connections.upsert({
    where: { userAccountId: user.id },
    create: { userAccountId: user.id, ...data },
    update: data,
  });

  await syncUser(user.id, { restoreDeleted: true });
  return getStatus(user);
};

export const syncNow = async (user) => {
  ensureConfigured();
  // Asking for a sync brings back a calendar or meetings the person deleted.
  await connections.updateMany({
    where: { userAccountId: user.id, status: "CALENDAR_DELETED" },
    data: { status: "ACTIVE", syncPending: true },
  });
  await syncUser(user.id, { restoreDeleted: true });
  return getStatus(user);
};

export const disconnect = async (user) => {
  ensureConfigured();
  await running.get(user.id)?.promise;

  const connection = await connections.findUnique({ where: { userAccountId: user.id } });
  if (connection) {
    await removeFromGoogle(connection);
    await connections.deleteMany({ where: { userAccountId: user.id } });
  }
  return getStatus(user);
};
