/* global chrome */
/**
 * Runs on the Mentor-Mentee app. Bridges the page and the extension:
 *  page -> extension : Sync popup opened/closed
 *  extension -> page : tables read from the portal
 * Messages are only exchanged with this same window and origin.
 */
(function boot() {
  // One live copy per tab. After the extension is reloaded, the old copy loses
  // its connection, stops its heartbeat and ignores messages; a fresh copy takes over.
  const BEAT = "mmAppBridgeBeat";
  if (Date.now() - Number(document.documentElement.dataset[BEAT] || 0) < 5000) {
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
    else clearInterval(beatTimer);
  };
  const beatTimer = setInterval(beat, 2000);
  beat();

  const VERSION = chrome.runtime.getManifest().version;

  const hello = () =>
    window.postMessage({ source: "mm-ext", type: "hello", version: VERSION }, window.location.origin);

  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== window.location.origin) return;
    const data = event.data || {};
    if (data.source !== "mm-app" || !alive()) return;

    if (data.type === "ping") hello();

    if (data.type === "sync-state") {
      chrome.runtime
        .sendMessage({ type: "app-sync-state", active: Boolean(data.active), syncType: data.syncType })
        .catch(() => {});
    }

    if (data.type === "diag") {
      chrome.runtime
        .sendMessage({ type: "app-diagnostics" })
        .then((info) => window.postMessage({ source: "mm-ext", type: "diag", info }, window.location.origin))
        .catch(() => {});
    }

    if (data.type === "fetch-all") {
      chrome.runtime
        .sendMessage({ type: "app-fetch-all" })
        .then((response) =>
          window.postMessage(
            { source: "mm-ext", type: "fetch-progress", message: response?.opened ? "Opened ESPro attendance in a new tab. Log in if asked; reading starts automatically." : "Reading your semesters on the ESPro tab…" },
            window.location.origin,
          ),
        )
        .catch(() => {});
    }
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === "snapshot") {
      window.postMessage({ source: "mm-ext", type: "snapshot", payload: message.payload }, window.location.origin);
    }
    if (message?.type === "fetch-progress") {
      window.postMessage(
        { source: "mm-ext", type: "fetch-progress", message: message.message, done: message.done, ok: message.ok },
        window.location.origin,
      );
    }
  });

  hello();
})();
