import React from "react";
import { Navigate } from "react-router-dom";

import authStorage from "../utils/storage";

/* ==========================================================
   PUBLIC-ONLY ROUTE (e.g. /login)
==========================================================

   A signed-in user who reaches the login page (Back button,
   trackpad swipe, bookmark) is sent to their own dashboard
   instead of seeing a login form while still signed in.

========================================================== */

const DASHBOARD_BY_ROLE = {
  ADMIN: "/admin/dashboard",
  SYSTEM_ADMIN: "/admin/dashboard",
  MENTOR: "/mentor/dashboard",
  STUDENT: "/student/dashboard",
};

const getSignedInUser = () => {
  if (
    !authStorage.getItem("accessToken") ||
    authStorage.getItem("isAuthenticated") !== "true"
  ) {
    return null;
  }

  try {
    return JSON.parse(authStorage.getItem("user") || "null");
  } catch {
    return null;
  }
};

const PublicOnlyRoute = ({ children }) => {
  const user = getSignedInUser();
  const dashboard = user && DASHBOARD_BY_ROLE[user.role];

  if (!dashboard) return children;

  if (user.mustChangePassword === true) {
    return <Navigate to="/change-password" replace />;
  }

  return <Navigate to={dashboard} replace />;
};

export default PublicOnlyRoute;
