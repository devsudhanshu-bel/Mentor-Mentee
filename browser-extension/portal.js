/* global chrome */
/**
 * Runs on ESPro / Knowledge Pro pages (every frame).
 *
 * While a Mentor-Mentee Sync is open it reads the page's tables / attendance
 * cards and visible text and hands them to the extension background.
 *
 * "Fetch all completed semesters" (started from the Sync popup): on the ESPro
 * attendance page it switches the Semester selector to each COMPLETED semester
 * in turn and reads that semester's course cards. It only changes what the
 * page displays. It never reads form fields, never types, never submits forms
 * and never logs in.
 */
(function boot() {
  // Only the university portals themselves, not other services on the same
  // domain (e.g. the campus Wi-Fi login page on port 8090).
  if (location.port || /^sophos/i.test(location.hostname) || /^(www\.)?christuniversity\.in$/i.test(location.hostname)) return;

  // One live copy per frame. When the extension is reloaded, copies already
  // running in open tabs lose their connection; they stop their heartbeat and
  // a freshly injected copy takes over.
  const BEAT = "mmPortalSyncBeat";
  const lastBeat = Number(document.documentElement.dataset[BEAT] || 0);
  if (Date.now() - lastBeat < 5000) {
    // Another copy beat recently. It may be a dead copy from before an
    // extension reload (it stops beating), so check again shortly and take
    // over then, instead of leaving the page without a working copy.
    boot.tries = (boot.tries || 0) + 1;
    if (boot.tries <= 3) setTimeout(boot, 6000);
    return;
  }
  const alive = () => {
    try {
      return Boolean(chrome.runtime?.id);
    } catch {
      return false;
    }
  };
  const beat = () => {
    if (alive()) document.documentElement.dataset[BEAT] = String(Date.now());
  };
  beat();
  const beatTimer = setInterval(beat, 2000);

  const ATTENDANCE_URL = "https://cue.christuniversity.in/main/attendence";
  const isTopFrame = window.top === window;

  const clean = (value) => String(value || "").replace(/\s+/g, " ").trim();
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const textBefore = (doc, element) => {
    try {
      const range = doc.createRange();
      range.setStart(doc.body, 0);
      range.setEndBefore(element);
      return clean(range.toString()).slice(-400);
    } catch {
      return "";
    }
  };

  const GRID = '[role="table"],[role="grid"],[role="treegrid"]';
  const CELL = '[role="cell"],[role="gridcell"],[role="columnheader"],[role="rowheader"]';

  const snapshot = () => {
    const doc = document;

    // 1. Plain HTML tables (innermost only).
    const htmlTables = Array.from(doc.querySelectorAll("table"))
      .filter((table) => !table.querySelector("table") && !table.closest(GRID))
      .map((table) => ({
        context: textBefore(doc, table),
        rows: Array.from(table.rows)
          .map((tr) => Array.from(tr.cells).map((td) => clean(td.innerText || td.textContent)))
          .filter((row) => row.some(Boolean)),
      }));

    // 2. Grids drawn with <div>s (ARIA roles).
    const ariaTables = Array.from(doc.querySelectorAll(GRID))
      .filter((grid) => !grid.querySelector(GRID))
      .map((grid) => ({
        context: textBefore(doc, grid),
        rows: Array.from(grid.querySelectorAll('[role="row"]'))
          .filter((row) => row.closest(GRID) === grid)
          .map((row) =>
            Array.from(row.querySelectorAll(CELL))
              .filter((cell) => cell.closest('[role="row"]') === row)
              .map((cell) => clean(cell.innerText || cell.textContent)),
          )
          .filter((row) => row.some(Boolean)),
      }));

    const tables = [...htmlTables, ...ariaTables].filter((table) => table.rows.length > 1);

    return {
      url: location.href, // the SPA changes its address without reloading
      title: doc.title || "",
      text: clean(doc.body ? doc.body.innerText : "").slice(0, 20000),
      tables,
    };
  };

  let active = false;
  let lastSent = "";
  let timer = null;
  let fetchingAll = false;
  let startTimer = null;

  const send = (force = false) => {
    if (!active || !document.body) return;
    const data = snapshot();
    const key = JSON.stringify([data.url, data.tables, data.text.slice(0, 4000)]);
    if (!force && key === lastSent) return;
    lastSent = key;
    if (!alive()) return;
    try {
      chrome.runtime.sendMessage({ type: "portal-snapshot", snapshot: data }).catch(() => {});
    } catch {
      /* extension reloaded: this copy is retiring */
    }
  };

  const schedule = () => {
    if (fetchingAll) return; // the semester loop sends its own snapshots
    clearTimeout(timer);
    timer = setTimeout(send, 1500); // wait for the page to finish loading its data
  };

  const progress = (message, extra = {}) => {
    if (!alive()) return;
    try {
      chrome.runtime.sendMessage({ type: "fetch-progress", message, ...extra }).catch(() => {});
    } catch {
      /* extension reloaded */
    }
  };

  /* ---------------- ESPro semester selector ---------------- */

  const visible = (element) => element && element.getClientRects().length > 0;

  const findSemesterSelect = () => {
    const candidates = Array.from(
      document.querySelectorAll('[role="combobox"], [aria-haspopup="listbox"], select'),
    ).filter(visible);
    return (
      candidates.find((el) => /SEMESTER\s*[-–]/i.test(el.textContent || "")) ||
      candidates.find((el) => /semester/i.test(el.closest("label, div, fieldset")?.textContent || "")) ||
      null
    );
  };

  const pressOpen = (element) => {
    for (const type of ["mousedown", "mouseup", "click"]) {
      element.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, button: 0 }));
    }
  };

  const waitFor = async (check, timeoutMs = 10000, stepMs = 250) => {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      const value = check();
      if (value) return value;
      await sleep(stepMs);
    }
    return null;
  };

  const readOptions = () =>
    Array.from(document.querySelectorAll('[role="option"]'))
      .filter(visible)
      .map((el) => ({ el, text: clean(el.textContent) }));

  // Every listed semester except the current one ("[On Roll]"). ESPro may label
  // finished semesters differently ("[Semester Completed]", "[Result Awaited]", ...).
  const isPastSemester = (text) => /SEMESTER/i.test(text) && !/on\s*roll|current/i.test(text);

  // The "Course Overview" view switch on the attendance page (tab or button).
  // The "Course Overview" view switch on the attendance page. Its label can
  // carry an icon (e.g. an icon-font ligature such as "menu_book"), so match
  // text that CONTAINS "Course Overview", take the most specific element, and
  // return its clickable container (tab / button / link) when it has one.
  const findCourseOverview = () => {
    const CLICKABLE = '[role="tab"], button, [role="button"], a';
    const hasLabel = (el) => /course\s*overview/i.test(clean(el.textContent));
    const candidates = Array.from(document.querySelectorAll(`${CLICKABLE}, div, span, li, p`))
      .filter(visible)
      .filter((el) => hasLabel(el) && clean(el.textContent).length <= 60);
    if (!candidates.length) return null;
    // Most specific match: the one with the shortest text.
    candidates.sort((a, b) => clean(a.textContent).length - clean(b.textContent).length);
    const label = candidates[0];
    return label.closest(CLICKABLE) || label;
  };

  const closeMenu = () =>
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

  async function fetchAllSemesters() {
    if (fetchingAll || !isTopFrame) return;
    if (!/\/main\/attend/i.test(location.pathname)) {
      // Go to the attendance page; the loop resumes after it loads.
      progress("Opening the ESPro attendance page…");
      sessionStorage.setItem("mmFetchAllPending", String(Date.now()));
      location.href = ATTENDANCE_URL;
      return;
    }

    fetchingAll = true;
    clearTimeout(timer);
    try {
      const select = await waitFor(findSemesterSelect, 15000);
      sessionStorage.removeItem("mmFetchAllPending"); // on the attendance page now: the request is handled
      if (!select) {
        progress("Could not find the Semester selector on the attendance page.", { done: true, ok: false });
        return;
      }

      // Native <select> (unlikely on ESPro, but cheap to support).
      if (select.tagName === "SELECT") {
        const completed = Array.from(select.options).filter((o) => isPastSemester(o.text));
        for (const [index, option] of completed.entries()) {
          progress(`Reading ${clean(option.text)} (${index + 1}/${completed.length})…`);
          select.value = option.value;
          select.dispatchEvent(new Event("change", { bubbles: true }));
          await sleep(2500);
          send(true);
        }
        progress(`Finished: read ${completed.length} completed semester(s).`, { done: true, ok: true });
        return;
      }

      pressOpen(select);
      const options = await waitFor(() => {
        const found = readOptions();
        return found.length ? found : null;
      }, 8000);
      if (!options) {
        progress("Could not open the Semester list.", { done: true, ok: false });
        return;
      }
      const allLabels = options.map((o) => o.text);
      const completedLabels = allLabels.filter(isPastSemester);
      progress(`ESPro lists: ${allLabels.join(", ")}. Reading every semester except the current one…`);
      closeMenu();
      await sleep(400);

      if (!completedLabels.length) {
        progress(`No past semesters were listed (ESPro shows: ${allLabels.join(", ") || "nothing"}).`, { done: true, ok: false });
        return;
      }

      let read = 0;
      for (const [index, label] of completedLabels.entries()) {
        progress(`Reading ${label} (${index + 1}/${completedLabels.length})…`);
        const current = findSemesterSelect();
        if (!current) break;
        pressOpen(current);
        const option = await waitFor(() => readOptions().find((o) => o.text === label), 8000);
        if (!option) {
          closeMenu();
          continue;
        }
        option.el.click();

        // Wait for this semester to load, then make sure its course cards are
        // showing. Some semesters open in "Calendar View": switch the page to its
        // "Course Overview" view (display only) so the course-wise numbers appear.
        const semesterWord = label.match(/SEMESTER\s*[-–]\s*[IVX0-9]+/i)?.[0] || label;
        const semesterPattern = new RegExp(`${semesterWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![IVX0-9])`, "i");
        const pageText = () => clean(document.body.innerText);
        // Course-wise numbers are on screen, as cards ("Course-wise Attendance")
        // or as the list view table ("Attended / Scheduled" + "VIEW DETAILS" rows).
        const COURSE_VIEW = /Course-?\s*wise Attendance|Attended\s*\/\s*Scheduled/i;
        const cardsShown = () => {
          const text = pageText();
          const match = text.match(COURSE_VIEW);
          if (!match) return null;
          const header = text.slice(0, match.index);
          const hasRows = /Total\s+\d+\s+Present|\d+\s*\/\s*\d+[\s\S]*?VIEW\s+DETAILS/i.test(text.slice(match.index));
          return semesterPattern.test(header) && hasRows ? true : null;
        };
        await waitFor(() => (semesterPattern.test(pageText()) ? true : null), 10000);
        await sleep(1000);
        if (!cardsShown()) {
          const overview = findCourseOverview();
          if (overview) {
            progress(`Reading ${label}: opening Course Overview…`);
            // Full mouse sequence, like a real click (some UI kits listen to
            // pointer/mouse down rather than click).
            for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) {
              const Event = type.startsWith("pointer") && window.PointerEvent ? PointerEvent : MouseEvent;
              overview.dispatchEvent(new Event(type, { bubbles: true, cancelable: true, view: window, button: 0 }));
            }
          }
        }
        await waitFor(cardsShown, 12000);
        await sleep(800); // let the cards finish rendering
        send(true);
        read += 1;
        await sleep(500);
      }

      progress(`Finished: read ${read} of ${completedLabels.length} past semester(s): ${completedLabels.join(", ")}.`, {
        done: true,
        ok: read > 0,
      });
    } catch (error) {
      progress(`Stopped: ${error?.message || "unexpected error"}`, { done: true, ok: false });
    } finally {
      fetchingAll = false;
    }
  }

  /* ---------------- wiring ---------------- */

  const activate = () => {
    if (active) return;
    active = true;
    schedule();
    new MutationObserver(schedule).observe(document.documentElement, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  };

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "sync-started") {
      lastSent = "";
      activate();
      schedule();
    }
    if (message?.type === "fetch-all-semesters" && isTopFrame) {
      activate();
      fetchAllSemesters();
    }
  });

  // Ask whether a sync is open and whether "fetch all" is waiting to start.
  // Repeated in the top frame because the portal logs in and moves between
  // pages without reloading, so the first answer can come before login.
  const askBackground = (message) => {
    try {
      return chrome.runtime.sendMessage(message);
    } catch {
      return Promise.reject(new Error("extension reloaded"));
    }
  };

  const checkIn = () =>
    alive() &&
    askBackground({ type: "is-sync-active", url: location.href })
      .then((response) => {
        if (!response?.active) return;
        activate();
        if (!isTopFrame || fetchingAll || startTimer) return;
        // Keep the request in this tab until the loop really starts, so it
        // survives the portal's login redirects.
        if (response.fetchAll) sessionStorage.setItem("mmFetchAllPending", String(Date.now()));
        const pending = Number(sessionStorage.getItem("mmFetchAllPending") || 0);
        const onPortalPage = /^\/main\//.test(location.pathname);
        if (onPortalPage && pending && Date.now() - pending < 10 * 60 * 1000) {
          startTimer = setTimeout(() => {
            startTimer = null;
            fetchAllSemesters();
          }, 1500);
        }
      })
      .catch(() => {});

  checkIn();
  const checkInTimer = setInterval(() => {
    if (!alive()) {
      // Extension was reloaded or removed: this copy retires; a new one takes over.
      clearInterval(checkInTimer);
      clearInterval(beatTimer);
      active = false;
      return;
    }
    if (isTopFrame) checkIn();
  }, 3000);
})();
