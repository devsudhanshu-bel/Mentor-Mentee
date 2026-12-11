// Applies the saved theme before the first paint (no white flash).
// Dark mode is only used on /mentor pages. Kept in sync with src/utils/theme.js.
(function () {
  try {
    var pref = localStorage.getItem("mentorTheme") || "system";
    var dark = pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (dark && location.pathname.indexOf("/mentor") === 0) document.documentElement.classList.add("dark");
  } catch (e) { /* storage blocked: stay light */ }
})();
