import axios, { getAdapter } from "axios";

import authStorage from "../utils/storage";
const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
  withCredentials: true,
});

// ==========================================================
// REQUEST INTERCEPTOR
// ==========================================================
//
// JWT is attached automatically.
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
    const token = authStorage.getAccessToken();

    if (token) {
      config.headers.Authorization =
        `Bearer ${token}`;
    }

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

api.interceptors.response.use(
  (response) => {
    return response;
  },

  (error) => {
    if (error.response?.status === 401) {
      authStorage.removeItem("accessToken"
      );
      authStorage.removeItem("token");
      authStorage.removeItem("access_token");
      authStorage.removeItem("refreshToken");

      authStorage.removeItem("user"
      );

      authStorage.removeItem("userRole"
      );

      authStorage.removeItem("isAuthenticated"
      );

      window.location.href = "/";
    }

    return Promise.reject(error);
  }
);

// ==========================================================
// PAGE-OPEN CACHE (mentor read endpoints)
// ==========================================================
//
// Returning to a page (e.g. the dashboard) re-used to download everything
// again, which is slow on the test server. GET requests made while a page
// is opening (within 3 s of a route change) are answered from memory when
// the same data was fetched in the last 2 minutes. Later requests (refresh
// buttons, polling) always hit the server and update the memory. Any
// POST/PUT/PATCH/DELETE clears it, so saved changes show immediately.
// Identical simultaneous GETs share one request.
// ==========================================================

const CACHE_TTL_MS = 120_000;
const PAGE_OPEN_WINDOW_MS = 3_000;
const CACHEABLE = /^\/mentor\/(students|meetings|dashboard\/(overview|banner)|announcements|mentoring-attendance|profile|overview)\/?(\?|$)/;

const responseCache = new Map();
const inFlight = new Map();
let lastRouteChangeAt = Date.now();

export const markRouteChange = () => {
  lastRouteChangeAt = Date.now();
};

export const clearApiCache = () => {
  responseCache.clear();
};

window.addEventListener("api-cache-clear", clearApiCache);

const baseAdapter = getAdapter(axios.defaults.adapter);

const copy = (response, config) => ({
  ...response,
  config,
  data: typeof structuredClone === "function" ? structuredClone(response.data) : JSON.parse(JSON.stringify(response.data)),
});

api.defaults.adapter = async (config) => {
  const method = String(config.method || "get").toLowerCase();

  if (method !== "get") {
    clearApiCache();
    return baseAdapter(config);
  }

  const query = config.params ? `?${new URLSearchParams(config.params)}` : "";
  const path = `${config.url || ""}${query}`;

  if (!CACHEABLE.test(path)) return baseAdapter(config);

  const key = `${authStorage.getAccessToken() || ""}|${path}`;
  const cached = responseCache.get(key);
  const pageOpening = Date.now() - lastRouteChangeAt < PAGE_OPEN_WINDOW_MS;

  if (pageOpening && cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return copy(cached.response, config);
  }

  if (inFlight.has(key)) {
    return copy(await inFlight.get(key), config);
  }

  const request = baseAdapter(config)
    .then((response) => {
      if (response.status >= 200 && response.status < 300) {
        responseCache.set(key, { at: Date.now(), response });
      }
      return response;
    })
    .finally(() => inFlight.delete(key));

  inFlight.set(key, request);
  return copy(await request, config);
};

export default api;
