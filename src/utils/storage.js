/* ==========================================================
   AUTH STORAGE ("Remember me")
==========================================================

   All login/session data goes through this helper instead of
   touching localStorage directly.

   Remember me ON  -> localStorage   (stays signed in after the
                                      browser closes, until the
                                      token expires)
   Remember me OFF -> sessionStorage (signed out when the browser
                                      is closed)

   Reads check both stores, so sessions created before this change
   keep working. Removes clear both stores.

========================================================== */

const AUTH_KEYS = new Set([
  "accessToken",
  "token",
  "access_token",
  "refreshToken",
  "user",
  "userRole",
  "isAuthenticated",
]);

// Persisted preference; absent = remember (pre-existing behaviour).
const REMEMBER_KEY = "authRememberMe";

const safe = (fn, fallback = null) => {
  try {
    return fn();
  } catch {
    return fallback; // Storage can be blocked (private mode, policies).
  }
};

const isRemembered = () =>
  safe(() => localStorage.getItem(REMEMBER_KEY)) !== "false";

const activeStore = () => (isRemembered() ? localStorage : sessionStorage);
const otherStore = () => (isRemembered() ? sessionStorage : localStorage);

const authStorage = {
  /** Call once at login, before saving the session. */
  setRemember(remember) {
    safe(() => localStorage.setItem(REMEMBER_KEY, remember ? "true" : "false"));
    // Drop any session left in the store we are no longer using.
    for (const key of AUTH_KEYS) safe(() => otherStore().removeItem(key));
  },

  getItem(key) {
    return (
      safe(() => sessionStorage.getItem(key)) ??
      safe(() => localStorage.getItem(key))
    );
  },

  setItem(key, value) {
    if (!AUTH_KEYS.has(key)) {
      safe(() => localStorage.setItem(key, value));
      return;
    }
    safe(() => activeStore().setItem(key, value));
    safe(() => otherStore().removeItem(key));
  },

  removeItem(key) {
    safe(() => sessionStorage.removeItem(key));
    safe(() => localStorage.removeItem(key));
  },

  /** Remove every auth key from both stores (logout). */
  clear() {
    for (const key of AUTH_KEYS) this.removeItem(key);
  },
};

// The session token now lives in an HttpOnly cookie; drop any left by older versions.
for (const key of ["accessToken", "token", "access_token", "refreshToken"]) {
  authStorage.removeItem(key);
}

export default authStorage;
