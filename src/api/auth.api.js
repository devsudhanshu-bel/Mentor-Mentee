import api from "./axios";

import authStorage from "../utils/storage";
// ==========================================================
// LOGIN
// ==========================================================

// remember=true keeps the session after the browser closes ("Remember me");
// remember=false stores it for this browser session only.
export const login = async (identifier, password, remember = false) => {
  const response = await api.post("/auth/login", {
    identifier,
    password,
  });

  const { token, user } = response.data.data;

  // ========================================================
  // STORE AUTHENTICATION
  // ========================================================

  authStorage.setRemember(remember);

  authStorage.setItem("accessToken", token);

  authStorage.setItem("user", JSON.stringify(user));

  authStorage.setItem("userRole", user.role);

  authStorage.setItem("isAuthenticated", "true");

  return response.data;
};

// ==========================================================
// CHANGE PASSWORD
// ==========================================================

export const changePassword = async ({ currentPassword, newPassword }) => {
  const response = await api.post("/auth/change-password", {
    currentPassword,
    newPassword,
  });

  // ========================================================
  if (response.data?.token) {
    authStorage.setItem("accessToken", response.data.token);
  }

  // UPDATE STORED USER
  // ========================================================
  //
  // The backend has now completed the first-login
  // password requirement.
  //
  // ========================================================

  const storedUser = authStorage.getItem("user");

  if (storedUser) {
    try {
      const user = JSON.parse(storedUser);

      const updatedUser = {
        ...user,
        mustChangePassword: false,
      };

      authStorage.setItem("user", JSON.stringify(updatedUser));
    } catch {
      // Ignore malformed local storage.
    }
  }

  return response.data;
};

// ==========================================================
// LOGOUT
// ==========================================================

export const logout = () => {
  authStorage.removeItem("accessToken");

  authStorage.removeItem("user");

  authStorage.removeItem("userRole");

  authStorage.removeItem("isAuthenticated");
};


// ==========================================================
// EMAIL PASSWORD RESET
// ==========================================================

export const requestPasswordReset = async (email) => {
  const response = await api.post("/auth/password-reset/request", {
    email,
  });
  return response.data;
};

export const requestMyPasswordReset = async () => {
  const response = await api.post("/auth/password-reset/request-me");
  return response.data;
};

export const completePasswordReset = async ({ token, newPassword }) => {
  const response = await api.post("/auth/password-reset/complete", {
    token,
    newPassword,
  });
  return response.data;
};

