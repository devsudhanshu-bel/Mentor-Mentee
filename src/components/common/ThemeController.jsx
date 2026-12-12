import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { applyTheme } from "../../utils/theme";
import { markRouteChange } from "../../api/axios";

/** Re-applies the theme on every route change (dark only on /mentor). */
const ThemeController = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    applyTheme(pathname);
    markRouteChange();
  }, [pathname]);

  return null;
};

export default ThemeController;
