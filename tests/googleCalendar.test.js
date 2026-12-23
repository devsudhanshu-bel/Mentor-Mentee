// Google Calendar sync against an in-memory Google and in-memory tables.
// No database and no network are used.
// Run: npm test
import "dotenv/config";
import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";

Object.assign(process.env, {
  GOOGLE_CLIENT_ID: "client",
  GOOGLE_CLIENT_SECRET: "secret",
  GOOGLE_TOKEN_KEY: "k".repeat(40),
  CLIENT_URL: "https://portal.example,https://www.portal.example",
  UPSTASH_REDIS_REST_URL: "",
  UPSTASH_REDIS_REST_TOKEN: "",
});

const { default: db } = await import("../src/config/prisma.hod.js");
const { default: app } = await import("../src/app.js");
const { generateAccessToken } = await import("../src/utils/jwt.js");
const { buildEvents, syncMentorMeetings } = await import(
  "../src/modules/googleCalendar/googleCalendar.service.js"
);

const SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
const HOUR = 60 * 60 * 1000;

const users = {
  student: { id: "student", role: "STUDENT" },
  mentor: { id: "mentor", role: "MENTOR" },
  admin: { id: "admin", role: "ADMIN" },
};
for (const user of Object.values(users)) {
  Object.assign(user, { username: user.id, password: "hash", isActive: true, mustChangePassword: false });
}

let rows;
let meetings;
let google;

/* ---------- tables ---------- */

const matches = (row, where) =>
  Object.entries(where).every(([key, value]) => {
    if (key === "user_accounts") return true;
    if (value && typeof value === "object") {
      return "in" in value ? value.in.includes(row[key]) : row[key] !== value.not;
    }
    return row[key] === value;
  });

const table = db.google_calendar_connections;
db.user_accounts.findUnique = async ({ where }) => users[where.id] || null;
table.findUnique = async ({ where, select }) => {
  const row = rows.get(where.userAccountId);
  if (!row) return null;
  if (select) return Object.fromEntries(Object.keys(select).map((key) => [key, row[key]]));
  return { ...row, user_accounts: users[row.userAccountId] };
};
table.findMany = async ({ where }) => [...rows.values()].filter((row) => matches(row, where));
table.count = async ({ where }) => [...rows.values()].filter((row) => matches(row, where)).length;
table.updateMany = async ({ where, data }) => {
  for (const row of rows.values()) if (matches(row, where)) Object.assign(row, data);
};
table.upsert = async ({ where, create, update }) => {
  const row = rows.get(where.userAccountId);
  if (row) Object.assign(row, update);
  else rows.set(where.userAccountId, { ...create });
};
table.deleteMany = async ({ where }) => rows.delete(where.userAccountId);
db.mentor_meetings.findMany = async ({ where }) =>
  meetings.filter((meeting) => meeting.endAt > where.endAt.gt && meeting.status !== where.status.not);

/* ---------- Google ---------- */

const realFetch = globalThis.fetch;
const reply = (status, body = {}) => new Response(status === 204 ? null : JSON.stringify(body), { status });

globalThis.fetch = async (input, options = {}) => {
  const url = new URL(input);
  if (url.hostname === "127.0.0.1") return realFetch(input, options);
  const method = options.method || "GET";
  google.calls.push(`${method} ${url.pathname}`);

  if (url.pathname === "/token") {
    if (google.revoked) return reply(400, { error: "invalid_grant" });
    if (options.body.get("grant_type") === "refresh_token") return reply(200, { access_token: "access" });
    const idToken = `x.${Buffer.from(JSON.stringify({ email: google.email })).toString("base64url")}.x`;
    return reply(200, { access_token: "access", refresh_token: "refresh-me", id_token: idToken, scope: google.scope });
  }
  if (url.pathname === "/revoke") return reply(200);
  if (google.down) return reply(503, { error: { errors: [{ reason: "backendError" }] } });

  const [, , , , calendarId, , eventId] = url.pathname.split("/");
  if (!calendarId) {
    const id = `calendar-${google.calendars.size + 1}`;
    google.calendars.set(id, new Map());
    return reply(200, { id });
  }
  const events = google.calendars.get(calendarId);
  if (!events) return reply(404, { error: { errors: [{ reason: "notFound" }] } });
  if (method === "DELETE" && !eventId) return google.calendars.delete(calendarId), reply(204);
  if (method === "GET") {
    const from = new Date(url.searchParams.get("timeMin"));
    return reply(200, { items: [...events.values()].filter((event) => new Date(event.end.dateTime) > from) });
  }
  if (method === "DELETE") return (events.get(eventId).status = "cancelled"), reply(204);
  const event = JSON.parse(options.body);
  assert.match(event.id, /^[a-v0-9]{5,1024}$/);
  if (method === "POST" && events.has(event.id)) return reply(409, { error: { errors: [{ reason: "duplicate" }] } });
  events.set(event.id, event);
  return reply(200, event);
};

/* ---------- helpers ---------- */

const meeting = (id, hours, extra = {}) => ({
  id,
  groupId: null,
  title: `Meeting ${id}`,
  mode: "IN_PERSON",
  venue: "Room 1",
  meetingLink: null,
  status: "SCHEDULED",
  startAt: new Date(Date.now() + hours * HOUR),
  endAt: new Date(Date.now() + (hours + 1) * HOUR),
  teachers: { fullName: "Dr Mentor" },
  students: { fullName: "Asha" },
  ...extra,
});

const live = (calendarId = "calendar-1") =>
  [...google.calendars.get(calendarId).values()].filter((event) => event.status !== "cancelled");
const writes = () => google.calls.filter((call) => /^(POST|PUT|DELETE) .*\/events/.test(call)).length;

let server;
let base;
const call = (user, method, path, body, origin = "https://portal.example") =>
  new Promise((resolve, reject) => {
    const req = http.request(`${base}/api/google-calendar${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Origin: origin,
        ...(user ? { Cookie: `accessToken=${generateAccessToken(users[user])}` } : {}),
      },
    }, (res) => {
      let text = "";
      res.on("data", (chunk) => { text += chunk; });
      res.on("end", () => resolve({ status: res.statusCode, text, ...JSON.parse(text) }));
    });
    req.on("error", reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });

const connect = async (user = "student") => {
  const { data } = await call(user, "POST", "/connect");
  const state = new URL(data.url).searchParams.get("state");
  return call(user, "POST", "/callback", { code: "code", state });
};

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

beforeEach(() => {
  rows = new Map();
  meetings = [meeting("a", 24), meeting("b", 48), meeting("old", -48)];
  google = { calendars: new Map(), calls: [], email: "asha@gmail.com", scope: `openid email ${SCOPE}` };
});

/* ---------- tests ---------- */

test("connecting asks for an account and only the narrow calendar permission", async () => {
  const { data } = await call("student", "POST", "/connect", undefined, "https://www.portal.example");
  const query = new URL(data.url).searchParams;
  assert.equal(query.get("scope"), `openid email ${SCOPE}`);
  assert.match(query.get("prompt"), /select_account/);
  assert.equal(query.get("redirect_uri"), "https://www.portal.example/google-calendar");
});

test("connecting adds upcoming meetings only, with reminders, and hides the token", async () => {
  const res = await connect();
  assert.equal(res.status, 200);
  assert.equal(res.data.googleEmail, "asha@gmail.com");
  assert.equal(res.data.syncPending, false);
  assert.doesNotMatch(res.text, /refresh/i);
  assert.doesNotMatch(rows.get("student").refreshTokenEnc, /refresh-me/);

  assert.deepEqual(live().map((event) => event.summary), [
    "Meeting a (with Dr Mentor)",
    "Meeting b (with Dr Mentor)",
  ]);
  assert.deepEqual(live()[0].reminders.overrides.map((item) => item.minutes), [60, 10]);
});

test("new, moved and cancelled meetings follow, and nothing is rewritten needlessly", async () => {
  await connect();
  let before = writes();
  await syncMentorMeetings("mentor");
  assert.equal(writes(), before);

  meetings[0].startAt = new Date(Date.now() + 30 * HOUR);
  meetings[0].endAt = new Date(Date.now() + 31 * HOUR);
  meetings[1].status = "CANCELLED";
  meetings.push(meeting("c", 72));
  before = writes();
  await syncMentorMeetings("mentor");
  assert.equal(writes() - before, 3);
  assert.deepEqual(live().map((event) => event.summary[8]).sort(), ["a", "c"]);
  assert.equal(live()[0].start.dateTime, meetings[0].startAt.toISOString());
});

test("background syncs leave a deleted event out until the meeting changes", async () => {
  await connect();
  live()[0].status = "cancelled";
  await syncMentorMeetings("mentor");
  assert.equal(live().length, 1);
  meetings[0].venue = "Room 2";
  await syncMentorMeetings("mentor");
  assert.equal(live().length, 2);
});

test("Sync now brings back deleted meetings, but not cancelled ones", async () => {
  await connect();
  for (const event of live()) event.status = "cancelled";
  // Google may return only the id of a deleted event.
  delete [...google.calendars.get("calendar-1").values()][1].extendedProperties;
  await call("student", "POST", "/sync");
  assert.equal(live().length, 2);

  meetings[0].status = "CANCELLED";
  await call("student", "POST", "/sync");
  await call("student", "POST", "/sync");
  assert.deepEqual(live().map((event) => event.summary[8]), ["b"]);
});

test("Sync now still restores when another sync is already running", async () => {
  await connect();
  live()[0].status = "cancelled";
  await Promise.all([syncMentorMeetings("mentor"), call("student", "POST", "/sync")]);
  assert.equal(live().length, 2);
});

test("an overdue meeting moved to a new date is brought back", async () => {
  await connect();
  const event = live()[0];
  event.start.dateTime = event.end.dateTime = new Date(Date.now() - HOUR).toISOString();
  meetings[0].venue = "Room 2";
  await call("student", "POST", "/sync");
  assert.equal(live().find((item) => item.id === event.id).location, "Room 2");
});

test("a mentor gets a group meeting once", () => {
  const startAt = new Date(Date.now() + HOUR);
  const events = buildEvents(["x", "y", "z"].map((id) => meeting(id, 1, { groupId: "g", startAt })), "MENTOR");
  assert.equal(events.length, 1);
  assert.match(events[0].summary, /group of 3/);
});

test("when Google is down the sync stays pending and later succeeds", async () => {
  google.down = true;
  const res = await connect();
  assert.equal(res.status, 200);
  assert.equal(rows.get("student").syncPending, true);
  google.down = false;
  await call("student", "POST", "/sync");
  assert.equal(rows.get("student").syncPending, false);
  assert.equal(live().length, 2);
});

test("access removed in Google asks the person to reconnect", async () => {
  await connect();
  google.revoked = true;
  assert.equal((await call("student", "POST", "/sync")).data.status, "RECONNECT");
  google.revoked = false;
  assert.equal((await connect()).data.status, "ACTIVE");
  assert.equal(google.calendars.size, 1);
});

test("a calendar deleted in Google is only recreated when asked", async () => {
  await connect();
  google.calendars.clear();
  await syncMentorMeetings("mentor");
  assert.equal(rows.get("student").status, "CALENDAR_DELETED");
  await syncMentorMeetings("mentor");
  assert.equal(google.calendars.size, 0);
  assert.equal((await call("student", "POST", "/sync")).data.status, "ACTIVE");
  assert.equal(live().length, 2);
});

test("switching account cleans up the old one; disconnecting removes everything", async () => {
  await connect();
  google.email = "asha@university.example";
  google.calendars.set("keep", new Map());
  await connect();
  assert.equal(google.calendars.has("calendar-1"), false);
  assert.equal(rows.get("student").googleEmail, "asha@university.example");

  const res = await call("student", "DELETE", "/");
  assert.equal(res.data.connected, false);
  assert.equal(rows.size, 0);
  assert.deepEqual([...google.calendars.keys()], ["keep"]);
  assert.ok(google.calls.includes("POST /revoke"));
});

test("refuses someone else's sign-in, a missing permission, admins and visitors", async () => {
  const { data } = await call("mentor", "POST", "/connect");
  const state = new URL(data.url).searchParams.get("state");
  assert.equal((await call("student", "POST", "/callback", { code: "code", state })).status, 400);
  assert.equal(
    (await call("student", "POST", "/callback", { code: "code", state: generateAccessToken(users.student) })).status,
    400,
  );

  google.scope = "openid email";
  assert.equal((await connect()).status, 400);
  assert.equal(rows.size, 0);

  assert.equal((await call("admin", "GET", "/status")).status, 403);
  assert.equal((await call(null, "GET", "/status")).status, 401);
});

test("the feature is off when the server has no Google settings", async () => {
  const saved = process.env.GOOGLE_CLIENT_ID;
  process.env.GOOGLE_CLIENT_ID = "";
  assert.deepEqual((await call("student", "GET", "/status")).data, { available: false, connected: false });
  assert.equal((await call("student", "POST", "/connect")).status, 503);
  process.env.GOOGLE_CLIENT_ID = saved;
});
