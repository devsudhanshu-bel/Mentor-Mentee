// Login cookie, forced password change, session revocation and CSRF checks.
// The account table is replaced in memory; no database is used.
// Run: npm test
import "dotenv/config";
import test, { after, before, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { hashPassword } from "../src/utils/hash.js";

// Keep the rate-limit counters in memory, not in the shared Redis.
process.env.UPSTASH_REDIS_REST_URL = "";
process.env.UPSTASH_REDIS_REST_TOKEN = "";

const { default: hodPrisma } = await import("../src/config/prisma.hod.js");
const { default: app } = await import("../src/app.js");

let server;
let base;
let account;

const PASSWORD = "Correct-horse-1";
const hash = await hashPassword(PASSWORD);

hodPrisma.user_accounts.findUnique = async ({ where }) =>
  where.id === account.id || where.email === account.email ? { ...account } : null;
hodPrisma.user_accounts.update = async ({ data }) => {
  Object.assign(account, data);
  return { ...account };
};

// node:http, because fetch does not allow setting Origin reliably.
const call = (method, path, { body, cookie, origin } = {}) =>
  new Promise((resolve, reject) => {
    const req = http.request(base + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(cookie ? { Cookie: cookie } : {}),
        ...(origin ? { Origin: origin } : {}),
      },
    }, (res) => {
      let text = "";
      res.on("data", (chunk) => { text += chunk; });
      res.on("end", () => resolve({
        status: res.statusCode,
        body: JSON.parse(text),
        setCookie: res.headers["set-cookie"]?.[0] || "",
      }));
    });
    req.on("error", reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });

const login = (body = {}, options = {}) =>
  call("POST", "/api/auth/login", {
    body: { identifier: account.email, password: PASSWORD, ...body },
    ...options,
  });

const cookieOf = (res) => res.setCookie.split(";")[0];

// Admin-only route: 403 for a mentor proves the session itself was accepted.
const probe = (cookie) => call("POST", "/api/auth/password-reset/request-me", { cookie });

let n = 0;
beforeEach(() => {
  n += 1;
  account = {
    id: `user-${n}`, username: `user${n}`, email: `user${n}@example.com`,
    password: hash, role: "MENTOR", isActive: true, mustChangePassword: false,
  };
});

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

test("login sets an HttpOnly cookie and never returns the token", async () => {
  const res = await login();
  assert.equal(res.status, 200);
  assert.match(res.setCookie, /^accessToken=.+HttpOnly; SameSite=Strict/);
  assert.doesNotMatch(res.setCookie, /Max-Age/);
  assert.equal(res.body.data.token, undefined);
  assert.equal(res.body.data.user.password, undefined);

  assert.match((await login({ remember: true })).setCookie, /Max-Age=\d+/);
  assert.match((await probe(cookieOf(res))).body.message, /Only administrators/);
});

test("signing out ends that session only, even for a copied cookie", async () => {
  const [laptop, phone] = [cookieOf(await login()), cookieOf(await login())];
  assert.notEqual(laptop, phone);

  const out = await call("POST", "/api/auth/logout", { cookie: laptop });
  assert.equal(out.status, 200);
  assert.match(out.setCookie, /^accessToken=;/);
  assert.equal((await probe(laptop)).status, 401);

  assert.equal((await probe(phone)).status, 403); // still signed in
  assert.equal((await probe(cookieOf(await login()))).status, 403); // can sign in again at once
  for (const cookie of [undefined, "accessToken=made-up"]) {
    assert.equal((await call("POST", "/api/auth/logout", { cookie })).status, 200);
  }
});

test("unknown, disabled and wrong-password logins look the same", async () => {
  const wrong = await login({ password: "nope-nope" });
  const unknown = await login({ identifier: "nobody@example.com" });
  account.isActive = false;
  const disabled = await login();
  for (const res of [wrong, unknown, disabled]) {
    assert.equal(res.status, 401);
    assert.equal(res.body.message, "Invalid credentials");
  }
});

test("a student who never set a password cannot log in or use an old session", async () => {
  account.role = "STUDENT";
  const cookie = cookieOf(await login());
  account.mustChangePassword = true;

  const res = await login();
  assert.equal(res.status, 403);
  assert.equal(res.setCookie, "");

  const change = await call("POST", "/api/auth/change-password", {
    cookie, body: { currentPassword: PASSWORD, newPassword: "Another-pass-2" },
  });
  assert.equal(change.status, 401);

  account.password = null;
  assert.equal((await login()).status, 401);
});

test("a flagged mentor can only change the password, which ends old sessions", async () => {
  account.mustChangePassword = true;
  const old = cookieOf(await login());
  assert.match((await probe(old)).body.message, /Change your temporary password/);

  const wrong = await call("POST", "/api/auth/change-password", {
    cookie: old, body: { currentPassword: "wrong-one", newPassword: "Another-pass-2" },
  });
  assert.equal(wrong.status, 400);

  const changed = await call("POST", "/api/auth/change-password", {
    cookie: old, body: { currentPassword: PASSWORD, newPassword: "Another-pass-2" },
  });
  assert.equal(changed.status, 200);
  assert.equal(changed.body.token, undefined);

  assert.equal((await probe(old)).status, 401);
  assert.match((await probe(cookieOf(changed))).body.message, /Only administrators/);
});

test("logout clears the cookie", async () => {
  assert.match((await call("POST", "/api/auth/logout")).setCookie, /^accessToken=;/);
});

test("requests from another website are refused", async () => {
  assert.equal((await login({}, { origin: "https://evil.example" })).status, 403);
  assert.equal((await login({}, { origin: base })).status, 200);
});

test("login is blocked after 8 failures for one account", async () => {
  for (let i = 0; i < 8; i += 1) {
    assert.equal((await login({ password: "nope-nope" })).status, 401);
  }
  assert.equal((await login()).status, 429);
});
