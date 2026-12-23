import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const CALENDAR_URL = "https://www.googleapis.com/calendar/v3";

// Covers only calendars this app creates, never the person's own calendars.
const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";

export class GoogleError extends Error {
  constructor(status, reason) {
    super(`Google request failed (${status} ${reason})`);
    this.status = status;
    this.reason = reason;
  }
}

export const isConfigured = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) &&
  Buffer.byteLength(process.env.GOOGLE_TOKEN_KEY || "", "utf8") >= 32;

/* ---------- stored tokens (AES-256-GCM) ---------- */

const tokenKey = () =>
  createHash("sha256").update(process.env.GOOGLE_TOKEN_KEY).digest();

export const encryptToken = (token) => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", tokenKey(), iv);
  const data = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
};

export const decryptToken = (stored) => {
  const raw = Buffer.from(stored, "base64");
  const decipher = createDecipheriv("aes-256-gcm", tokenKey(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
};

/* ---------- requests ---------- */

const request = async (url, options = {}) => {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) });
  } catch (error) {
    throw new GoogleError(0, error.name || "network");
  }

  const body = await response.json().catch(() => null);

  if (!response.ok) {
    const error = body?.error;
    throw new GoogleError(
      response.status,
      typeof error === "string" ? error : error?.errors?.[0]?.reason || "unknown",
    );
  }

  return body;
};

const tokenRequest = (params) =>
  request(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      ...params,
    }),
  });

export const buildAuthUrl = ({ redirectUri, state }) =>
  `${AUTH_URL}?${new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: `openid email ${CALENDAR_SCOPE}`,
    access_type: "offline",
    // Always show the account chooser: many people keep their calendar on a
    // personal account rather than the one they last used.
    prompt: "select_account consent",
    state,
  })}`;

export const exchangeCode = async ({ code, redirectUri }) => {
  const tokens = await tokenRequest({
    grant_type: "authorization_code",
    code,
    redirect_uri: redirectUri,
  });

  // Received straight from Google over TLS, so its signature needs no check.
  const { email } = JSON.parse(
    Buffer.from(tokens.id_token.split(".")[1], "base64url").toString("utf8"),
  );

  return {
    email,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    // People can untick the calendar permission on Google's screen.
    calendarAllowed: String(tokens.scope).split(" ").includes(CALENDAR_SCOPE),
  };
};

export const refreshAccessToken = async (refreshToken) =>
  (await tokenRequest({ grant_type: "refresh_token", refresh_token: refreshToken })).access_token;

export const revokeToken = (token) =>
  request(REVOKE_URL, { method: "POST", body: new URLSearchParams({ token }) });

/* ---------- calendar ---------- */

const calendarRequest = (accessToken, method, path, body) =>
  request(`${CALENDAR_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });

const eventsPath = (calendarId) => `/calendars/${encodeURIComponent(calendarId)}/events`;

export const createCalendar = (accessToken, calendar) =>
  calendarRequest(accessToken, "POST", "/calendars", calendar);

export const deleteCalendar = (accessToken, calendarId) =>
  calendarRequest(accessToken, "DELETE", `/calendars/${encodeURIComponent(calendarId)}`);

export const listUpcomingEvents = async (accessToken, calendarId, timeMin) => {
  const events = [];
  let pageToken;

  do {
    const query = new URLSearchParams({
      timeMin: timeMin.toISOString(),
      showDeleted: "true",
      maxResults: "2500",
      ...(pageToken ? { pageToken } : {}),
    });
    const page = await calendarRequest(accessToken, "GET", `${eventsPath(calendarId)}?${query}`);
    events.push(...(page.items || []));
    pageToken = page.nextPageToken;
  } while (pageToken);

  return events;
};

const replaceEvent = (accessToken, calendarId, event) =>
  calendarRequest(accessToken, "PUT", `${eventsPath(calendarId)}/${event.id}`, event);

export const putEvent = async (accessToken, calendarId, event, exists) => {
  if (exists) return replaceEvent(accessToken, calendarId, event);

  try {
    return await calendarRequest(accessToken, "POST", eventsPath(calendarId), event);
  } catch (error) {
    // The id was used before, e.g. an overdue meeting moved to a new date.
    if (error.status === 409) return replaceEvent(accessToken, calendarId, event);
    throw error;
  }
};

export const deleteEvent = async (accessToken, calendarId, eventId) => {
  try {
    await calendarRequest(accessToken, "DELETE", `${eventsPath(calendarId)}/${eventId}`);
  } catch (error) {
    if (![404, 410].includes(error.status)) throw error;
  }
};
