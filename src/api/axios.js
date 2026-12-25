import axios from "axios";

import authStorage from "../utils/storage";
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true,
});

// ==========================================================
// REQUEST INTERCEPTOR
// ==========================================================
//
// The session cookie is sent automatically (withCredentials).
//
// We intentionally DO NOT set a global Content-Type here.
//
// Axios will automatically use:
// - application/json for normal JSON requests
// - multipart/form-data with the correct boundary for FormData
//
// ==========================================================

api.interceptors.request.use(
  (config) => {
    // ======================================================
    // FORM DATA HANDLING
    // ======================================================
    //
    // When the request body is FormData, allow Axios/browser
    // to automatically set the Content-Type and boundary.
    //
    // This is critical for Multer to receive req.file.
    //
    // ======================================================

    if (config.data instanceof FormData) {
      delete config.headers["Content-Type"];
      delete config.headers["content-type"];
    }

    return config;
  },

  (error) => {
    return Promise.reject(error);
  }
);

// ==========================================================
// RESPONSE INTERCEPTOR
// ==========================================================
//
// Handle expired/invalid JWT.
//
// ==========================================================

let leaving = false; // several requests can fail at once

api.interceptors.response.use(
  (response) => {
    return response;
  },

  (error) => {
    // A wrong password is also a 401: the form shows that message itself.
    if (error.response?.status === 401 && !error.config?.url?.startsWith("/auth/login")) {
      const wasSignedIn = Boolean(authStorage.getItem("user"));
      authStorage.clear();

      if (!leaving) {
        leaving = true;
        window.location.href = wasSignedIn ? "/login?ended=1" : "/";
      }
    }

    return Promise.reject(error);
  }
);

export default api;
