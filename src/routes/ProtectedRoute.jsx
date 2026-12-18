import { Navigate, Outlet } from "react-router-dom";

import authStorage from "../utils/storage";
const ProtectedRoute = ({ allowedRoles = [], allowPasswordChange = false }) => {
  // ========================================================
  // GET AUTHENTICATION DATA
  // ========================================================

  const isAuthenticated = authStorage.getItem("isAuthenticated") === "true";

  let user;

  // ========================================================
  // READ STORED USER
  // ========================================================

  try {
    const storedUser = authStorage.getItem("user");

    user = storedUser ? JSON.parse(storedUser) : null;
  } catch (error) {
    console.error("Invalid user data found in localStorage:", error);

    // ------------------------------------------------------
    // CLEAR INVALID AUTH DATA
    // ------------------------------------------------------

    authStorage.clear();

    return <Navigate to="/login" replace />;
  }

  // ========================================================
  // AUTHENTICATION CHECK
  // ========================================================

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />;
  }

  // ========================================================
  // AUTHORIZATION CHECK
  // ========================================================

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to="/login" replace />;
  }

  // ========================================================
  // FORCED PASSWORD CHANGE
  // ========================================================
  //
  // The backend refuses every other request until the password is changed.
  //
  // ========================================================

  if (
    user.mustChangePassword === true &&
    !allowPasswordChange
  ) {
    return <Navigate to="/change-password" replace />;
  }

  // ========================================================
  // AUTHORIZED
  // ========================================================

  return <Outlet />;
};

export default ProtectedRoute;
