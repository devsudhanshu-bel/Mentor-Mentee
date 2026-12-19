/* global chrome */
/**
 * Relay between portal pages (portal.js) and Mentor-Mentee tabs (app.js).
 *
 * - A Mentor-Mentee tab reports when its Sync popup is open ("active").
 * - Portal pages only read tables while at least one app tab is active.
 * - Tables are forwarded ONLY to active app tabs; nothing else is stored
 *   or sent anywhere.
 */

const PORTAL_HOST = "christuniversity.in";
const ESPRO_ATTENDANCE_URL = "https://cue.christuniversity.in/main/attendence";

// The Mentor-Mentee addresses come from manifest.json (the content script that
// runs app.js), so the packaging script only has to change the manifest.
const APP_MATCHES =
  chrome.runtime.getManifest().content_scripts.find((entry) => entry.js.includes("app.js"))?.matches || [];
const APP_ORIGINS = APP_MATCHES.map((pattern) => pattern.replace(/\/\*$/, ""));

// University portal pages only: not other services on the same domain, such
// as the campus Wi-Fi login page (sophos..., port 8090).
const isPortalUrl = (url) => {
  try {
    const { hostname, port } = new URL(url);
    if (port || /^sophos/i.test(hostname)) return false;
    return hostname === PORTAL_HOST || hostname.endsWith(`.${PORTAL_HOST}`);
  } catch {
    return false;
  }
};

const tabUrl = (tab) => tab.url || tab.pendingUrl || "";

async function portalTabs() {
  const tabs = await chrome.tabs.query({ url: PORTAL_PATTERNS });
  // Portal subdomains only (cue., kp., ...), not the university's main website.
  return tabs.filter((tab) => isPortalUrl(tabUrl(tab)) && !/^(www\.)?christuniversity\.in$/i.test(new URL(tabUrl(tab)).hostname));
}

const isAppUrl = (url) => {
  try {
    return APP_ORIGINS.includes(new URL(url).origin);
  } catch {
    return false;
  }
};

// tabId -> { syncType, since }. Kept in session storage so it survives the
// service worker going to sleep; cleared when the browser closes.
async function getActiveTabs() {
  const { activeTabs = {} } = await chrome.storage.session.get("activeTabs");
  return activeTabs;
}

async function setActiveTabs(activeTabs) {
  await chrome.storage.session.set({ activeTabs });
}

const PORTAL_PATTERNS = ["https://*.christuniversity.in/*", "http://*.christuniversity.in/*"];

// Portal tabs opened before the extension was installed (or reloaded) have no
// portal.js yet: add it. portal.js ignores a second copy of itself.
async function ensurePortalScript(tabId) {
  try {
    await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ["portal.js"] });
  } catch {
    /* tab not accessible (e.g. still loading, or a frame on another site) */
  }
}

async function tellPortalTabs(message) {
  const tabs = await portalTabs();
  for (const tab of tabs) {
    await ensurePortalScript(tab.id);
    chrome.tabs.sendMessage(tab.id, message).catch(() => {});
  }
}

// Same for Mentor-Mentee tabs that were already open: add app.js so the
// Sync popup can see the extension without a reload.
async function ensureAppScripts() {
  const tabs = await chrome.tabs.query({ url: APP_MATCHES });
  for (const tab of tabs) {
    chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["app.js"] }).catch(() => {});
  }
}

chrome.runtime.onInstalled.addListener(async () => {
  await ensureAppScripts();
  for (const tab of await portalTabs()) await ensurePortalScript(tab.id);
});

/* ---------- presence / usage indicator ---------- */

async function setBadge(text, title) {
  await chrome.action.setBadgeBackgroundColor({ color: "#0B63F6" }).catch(() => {});
  await chrome.action.setBadgeText({ text }).catch(() => {});
  if (title) await chrome.action.setTitle({ title }).catch(() => {});
}

async function refreshBadge() {
  const activeTabs = await getActiveTabs();
  const { fetchState } = await chrome.storage.session.get("fetchState");
  if (fetchState && !fetchState.done) {
    await setBadge("…", `Mentor-Mentee Portal Sync: ${fetchState.message}`);
  } else if (Object.keys(activeTabs).length) {
    await setBadge("ON", "Mentor-Mentee Portal Sync: a Sync is open, ESPro / Knowledge Pro pages are being read");
  } else {
    await setBadge("", "Mentor-Mentee Portal Sync: idle (nothing is read until you open Sync)");
  }
}

chrome.runtime.onStartup.addListener(refreshBadge);
chrome.runtime.onInstalled.addListener(refreshBadge);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    const senderUrl = sender.url || sender.tab?.url || "";

    // From a Mentor-Mentee tab: what is the extension doing? (shown in the Sync popup)
    if (message?.type === "app-diagnostics" && isAppUrl(senderUrl)) {
      const tabs = await portalTabs();
      const {
        lastCheckIn = null,
        fetchState = null,
        fetchAllPendingAt = 0,
        checkIns = {},
        lastCommand = null,
      } = await chrome.storage.session.get(["lastCheckIn", "fetchState", "fetchAllPendingAt", "checkIns", "lastCommand"]);
      const activeTabs = await getActiveTabs();
      sendResponse({
        version: chrome.runtime.getManifest().version,
        portalTabs: tabs.map((tab) => {
          let page = "(loading)";
          try {
            const url = new URL(checkIns[tab.id]?.url || tabUrl(tab));
            page = url.host + url.pathname;
          } catch {
            /* keep "(loading)" */
          }
          const seen = checkIns[tab.id]?.at;
          return seen ? `${page} [seen ${Math.round((Date.now() - seen) / 1000)}s ago]` : `${page} [not connected - reload this tab]`;
        }),
        lastCommand,
        activeSyncs: Object.keys(activeTabs).length,
        lastCheckIn,
        fetchState,
        fetchPending: Boolean(fetchAllPendingAt),
      });
      return;
    }

    // From a Mentor-Mentee tab: Sync popup opened or closed.
    if (message?.type === "app-sync-state" && isAppUrl(senderUrl) && sender.tab) {
      const activeTabs = await getActiveTabs();
      if (message.active) {
        activeTabs[sender.tab.id] = { syncType: message.syncType, since: Date.now() };
      } else {
        delete activeTabs[sender.tab.id];
      }
      await setActiveTabs(activeTabs);
      if (!message.active) await chrome.storage.session.remove("fetchState");
      await refreshBadge();
      if (message.active) await tellPortalTabs({ type: "sync-started" });
      sendResponse({ ok: true });
      return;
    }

    // From a Mentor-Mentee tab: "Fetch all completed semesters".
    if (message?.type === "app-fetch-all" && isAppUrl(senderUrl) && sender.tab) {
      await chrome.storage.session.set({ fetchState: { message: "Starting…", done: false, ok: true, at: Date.now() } });
      await refreshBadge();
      const esproTabs = (await portalTabs()).filter((tab) => new URL(tabUrl(tab)).hostname === "cue.christuniversity.in");
      const portalTab =
        esproTabs.find((tab) => tab.windowId === sender.tab.windowId && /\/main\//.test(tabUrl(tab))) ||
        esproTabs.find((tab) => /\/main\//.test(tabUrl(tab))) ||
        esproTabs.find((tab) => tab.windowId === sender.tab.windowId) ||
        esproTabs[0];
      await chrome.storage.session.set({
        lastCommand: { at: Date.now(), target: portalTab ? tabUrl(portalTab) : "opened a new ESPro tab" },
      });
      if (portalTab) {
        await ensurePortalScript(portalTab.id);
        chrome.tabs.sendMessage(portalTab.id, { type: "fetch-all-semesters" }).catch(() => {});
        await chrome.tabs.update(portalTab.id, { active: true });
        sendResponse({ ok: true, opened: false });
      } else {
        // No ESPro tab yet: open the attendance page in the same window. The
        // reader starts once the student has logged in and the page loads.
        await chrome.storage.session.set({ fetchAllPendingAt: Date.now() });
        await chrome.tabs.create({ url: ESPRO_ATTENDANCE_URL, windowId: sender.tab.windowId, active: true });
        sendResponse({ ok: true, opened: true });
      }
      return;
    }

    // From a portal page: should it read its tables (and start "fetch all")?
    if (message?.type === "is-sync-active" && isPortalUrl(senderUrl)) {
      const activeTabs = await getActiveTabs();
      const active = Object.keys(activeTabs).length > 0;
      let fetchAll = false;
      // The portal is a single-page app, so use the address the page reports
      // (sender.url can still be the login redirect address).
      const reported = typeof message.url === "string" ? message.url : "";
      const pageUrl =
        reported && isPortalUrl(reported) && new URL(reported).host === new URL(senderUrl).host ? reported : senderUrl;
      if (active && sender.frameId === 0 && /^https:\/\/cue\.christuniversity\.in\/main\//.test(pageUrl)) {
        const { fetchAllPendingAt = 0 } = await chrome.storage.session.get("fetchAllPendingAt");
        if (fetchAllPendingAt && Date.now() - fetchAllPendingAt < 10 * 60 * 1000) {
          fetchAll = true;
          await chrome.storage.session.remove("fetchAllPendingAt");
        }
      }
      if (sender.frameId === 0 && sender.tab) {
        const { checkIns = {} } = await chrome.storage.session.get("checkIns");
        checkIns[sender.tab.id] = { url: pageUrl, at: Date.now() };
        await chrome.storage.session.set({ checkIns, lastCheckIn: { url: pageUrl, at: Date.now(), fetchAll } });
      }
      sendResponse({ active, fetchAll });
      return;
    }

    // From a portal page: progress of "fetch all" -> Mentor-Mentee tabs.
    if (message?.type === "fetch-progress" && isPortalUrl(senderUrl)) {
      await chrome.storage.session.set({
        fetchState: { message: String(message.message || ""), done: Boolean(message.done), ok: Boolean(message.ok), at: Date.now() },
      });
      await refreshBadge();
      const activeTabs = await getActiveTabs();
      for (const tabId of Object.keys(activeTabs)) {
        chrome.tabs
          .sendMessage(Number(tabId), { type: "fetch-progress", message: String(message.message || ""), done: Boolean(message.done), ok: Boolean(message.ok) })
          .catch(() => {});
      }
      sendResponse({ ok: true });
      return;
    }

    // From a portal page: tables read from that page/frame.
    if (message?.type === "portal-snapshot" && isPortalUrl(senderUrl)) {
      const activeTabs = await getActiveTabs();
      // The portal is a single-page app: its address changes without a reload,
      // so prefer the address the page reports, if it is on the same portal host.
      const reported = message.snapshot?.url;
      const pageUrl =
        reported && isPortalUrl(reported) && new URL(reported).host === new URL(senderUrl).host ? reported : senderUrl;
      const payload = {
        url: pageUrl,
        snapshots: [{ ...message.snapshot, url: pageUrl }],
      };
      for (const tabId of Object.keys(activeTabs)) {
        chrome.tabs
          .sendMessage(Number(tabId), { type: "snapshot", payload })
          .catch(async () => {
            // Tab closed or navigated away: forget it.
            const current = await getActiveTabs();
            delete current[tabId];
            await setActiveTabs(current);
          });
      }
      sendResponse({ forwarded: Object.keys(activeTabs).length });
      return;
    }

    sendResponse({ ignored: true });
  })();
  return true; // async response
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  const activeTabs = await getActiveTabs();
  if (activeTabs[tabId]) {
    delete activeTabs[tabId];
    await setActiveTabs(activeTabs);
    await refreshBadge();
  }
});
