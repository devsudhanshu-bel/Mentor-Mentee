// Applies the saved theme before the first paint (no white flash).
// Dark mode is used on /mentor and /student pages. Kept in sync with src/utils/theme.js.
(function () {
  try {
    var pref = localStorage.getItem("mentorTheme") || "system";
    var dark = pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (location.pathname.indexOf("/student/") === 0) document.documentElement.classList.add("student-shell");
    if (dark && /^\/(mentor|student)\//.test(location.pathname)) document.documentElement.classList.add("dark");
  } catch (e) { /* storage blocked: stay light */ }
})();
