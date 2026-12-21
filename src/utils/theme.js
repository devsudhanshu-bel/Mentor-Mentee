import { useEffect, useState } from "react";

// Theme preference for the mentor and student sites: "light" | "dark" | "system".
// Dark mode is applied on /mentor and /student routes; admin pages have
// not been converted yet. public/theme-init.js mirrors this logic.
const KEY = "mentorTheme";
const EVENT = "mentor-theme-change";

export const getThemePreference = () => {
  try {
    return localStorage.getItem(KEY) || "system";
  } catch {
    return "system";
  }
};

const systemPrefersDark = () =>
  window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;

export const resolveTheme = (preference = getThemePreference()) =>
  preference === "dark" || (preference === "system" && systemPrefersDark())
    ? "dark"
    : "light";

export const applyTheme = (pathname = window.location.pathname) => {
  const dark = /^\/(mentor|student)\//.test(pathname) && resolveTheme() === "dark";
  document.documentElement.classList.toggle("dark", dark);
};

export const setThemePreference = (preference) => {
  try {
    localStorage.setItem(KEY, preference);
  } catch {
    /* ignore */
  }
  applyTheme();
  window.dispatchEvent(new Event(EVENT));
};

/** Current preference + resolved theme; re-renders on change. */
export const useTheme = () => {
  const [preference, setPreference] = useState(getThemePreference);
  const [resolved, setResolved] = useState(() => resolveTheme());

  useEffect(() => {
    const sync = () => {
      setPreference(getThemePreference());
      setResolved(resolveTheme());
      applyTheme();
    };
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");

    window.addEventListener(EVENT, sync);
    media?.addEventListener?.("change", sync);

    return () => {
      window.removeEventListener(EVENT, sync);
      media?.removeEventListener?.("change", sync);
    };
  }, []);

  return {
    preference,
    resolved,
    setPreference: setThemePreference,
    toggle: () => setThemePreference(resolved === "dark" ? "light" : "dark"),
  };
};
