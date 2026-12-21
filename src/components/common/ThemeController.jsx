import { useEffect, useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";
import { applyTheme } from "../../utils/theme";
import { markRouteChange } from "../../api/axios";

/** Re-applies the theme on every route change (dark on /mentor and /student). */
const ThemeController = () => {
  const { pathname } = useLocation();

  // Scopes src/student.css to the student pages, before they are painted.
  useLayoutEffect(() => {
    document.documentElement.classList.toggle("student-shell", pathname.startsWith("/student/"));
  }, [pathname]);

  useEffect(() => {
    applyTheme(pathname);
    markRouteChange();
  }, [pathname]);

  return null;
};

export default ThemeController;
