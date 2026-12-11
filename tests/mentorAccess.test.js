// Every mentor and chat API route must refuse requests without a valid login.
// Starts the Express app on a temporary port; needs no database, because the
// login check rejects these requests before any query runs.
// Run: npm test
import "dotenv/config";
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { default: app } = await import("../src/app.js");

const SAMPLE_ID = "00000000-0000-0000-0000-000000000000";

// Read the route definitions from the source, so new routes are covered.
const collectRoutes = () => {
  const mentorDir = path.join(root, "src/modules/mentor/routes");
  const files = [
    ...fs.readdirSync(mentorDir)
      .filter((name) => name.endsWith(".js"))
      .map((name) => ({ file: path.join(mentorDir, name), prefixes: ["/api/mentor", "/api/mentor/students"] })),
    { file: path.join(root, "src/modules/chat/messages.routes.js"), prefixes: ["/api/chat"] },
  ];

  const routes = new Set();

  for (const { file, prefixes } of files) {
    const source = fs.readFileSync(file, "utf8");

    for (const match of source.matchAll(/router\.(get|post|put|patch|delete)\(\s*["'`]([^"'`]+)["'`]/g)) {
      const routePath = match[2].replace(/:[A-Za-z]+/g, SAMPLE_ID);

      for (const prefix of prefixes) {
        routes.add(`${match[1].toUpperCase()} ${prefix}${routePath === "/" ? "" : routePath}`);
      }
    }
  }

  return [...routes];
};

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

const callAll = async (headers) => {
  const failures = [];
  const routes = collectRoutes();

  for (const route of routes) {
    const [method, url] = route.split(" ");
    const response = await fetch(baseUrl + url, {
      method,
      headers: { "Content-Type": "application/json", ...headers },
      body: ["GET", "DELETE"].includes(method) ? undefined : "{}",
    });

    // 404 = this prefix/path combination does not exist; anything else
    // except 401 means the route answered without a valid login.
    if (![401, 404].includes(response.status)) {
      failures.push(`${route} -> ${response.status}`);
    }
  }

  return { failures, count: routes.length };
};

test("found mentor and chat routes to check", () => {
  assert.ok(collectRoutes().length > 50, "expected to find the mentor routes");
});

test("every mentor/chat route refuses requests with no token", async () => {
  const { failures } = await callAll({});
  assert.deepEqual(failures, []);
});

test("every mentor/chat route refuses a fake token", async () => {
  const { failures } = await callAll({ Authorization: "Bearer abc.def.ghi" });
  assert.deepEqual(failures, []);
});
