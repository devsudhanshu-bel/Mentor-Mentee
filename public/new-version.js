// nginx sends this instead of a page file that an earlier release used and that is gone.
// It loads the site again, which brings the new version. At most once a minute, so never a loop.
const RELOADED_AT = "newVersionReload"; // also used by ErrorBoundary.jsx
if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT)) > 60_000) {
  sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  window.location.reload();
  await new Promise(() => {}); // keep the loading sign until then
}
throw new Error("Failed to fetch dynamically imported module");
