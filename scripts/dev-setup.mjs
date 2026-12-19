#!/usr/bin/env node
/**
 * Mentor-Mentee one-click local setup + start (Windows).
 * Launched by start-mentor-mentee.bat; identical copy lives in both branches.
 *
 *  1. Locates (or clones) the sibling repo: frontend <-> backend
 *  2. Installs npm dependencies (falls back to the npmmirror registry if npmjs is blocked)
 *  3. Generates the Prisma client
 *  4. Creates backend/.env, frontend/.env and backend/.env.tunnel on first run (asks once)
 *  5. Opens the SSH tunnel window (you type your key passphrase there)
 *  6. Starts backend + frontend in their own windows and opens the browser
 *
 * Every run first pulls the latest pushed code for both branches (only when the
 * repo has no local changes), then reinstalls packages only if package-lock.json
 * changed and regenerates Prisma only if the schema changed.
 *
 * Default: production build of the LATEST source (vite build + vite preview)
 *          on http://localhost:5173.
 * Flags: --dev        editable source with instant reload (vite dev server)
 *        --snapshot   frozen production capture (live-release/, npm run dev:live)
 *        --no-pull    don't update to the latest pushed code
 *        --reinstall  force npm ci + prisma generate
 *        --no-browser  --setup-only
 * Never commits or prints secrets. All generated files are git-ignored.
 */
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath } from "node:url";

const ARGS = new Set(process.argv.slice(2));
// Default mode = production build of the latest code ("live"); --dev = source with hot reload.
const LIVE = !ARGS.has("--dev");
const SNAPSHOT = LIVE && ARGS.has("--snapshot");
const PULL = !ARGS.has("--no-pull");
const PORTS = { db: 5433, api: 5000, web: 5173 };
const MAX_HTTP_BODY_BYTES = 64 * 1024;
const MIRROR = "https://registry.npmmirror.com";
const BRANCH = { frontend: "vps-frontend-latest", backend: "vps-backend-latest" };

const say = (msg = "") => console.log(msg);
const step = (n, msg) => say(`\n[${n}/6] ${msg}`);
const fail = (msg) => {
  console.error(`\n  ✖ ${msg}\n\n  See docs/STARTUP.md for help.`);
  process.exit(1);
};

/* ---------- locate repos ---------- */
const here = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const role = fs.existsSync(path.join(here, "prisma")) ? "backend" : "frontend";
const other = role === "backend" ? "frontend" : "backend";
const dirs = { [role]: here, [other]: path.join(path.dirname(here), other) };

const run = (cmd, args, opts = {}) =>
  spawnSync([cmd, ...args].join(" "), { stdio: "inherit", shell: true, ...opts }).status === 0;

/* ---------- prompts (masked for passwords, works when piped too) ---------- */
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
const lines = [];
let waiter = null;
rl.on("line", (l) => (waiter ? (waiter(l), (waiter = null)) : lines.push(l)));
const ask = (q, { secret = false, def = "" } = {}) =>
  new Promise((resolve) => {
    const label = `  ${q}${def ? ` [${def}]` : ""}: `;
    if (secret && process.stdin.isTTY) {
      rl.output.write(label);
      rl._writeToOutput = (s) => rl.output.write(s.includes("\n") ? "\n" : "*");
    } else {
      rl.output.write(label);
    }
    const done = (v) => {
      rl._writeToOutput = (s) => rl.output.write(s);
      resolve(v.trim() || def);
    };
    lines.length ? done(lines.shift()) : (waiter = done);
  });

/* ---------- helpers ---------- */
const readEnv = (file) =>
  Object.fromEntries(
    (fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "")
      .split(/\r?\n/)
      .filter((l) => /^[A-Z0-9_]+=/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")])
  );
// Installed packages differ from package-lock.json? (npm keeps node_modules/.package-lock.json)
const depsOutdated = (dir) => {
  try {
    const want = JSON.parse(fs.readFileSync(path.join(dir, "package-lock.json"), "utf8")).packages || {};
    const have = JSON.parse(fs.readFileSync(path.join(dir, "node_modules", ".package-lock.json"), "utf8")).packages || {};
    for (const [name, pkg] of Object.entries(want)) {
      if (!name || pkg.optional) continue; // root entry / platform-specific optional packages
      if (have[name]?.version !== pkg.version) return true;
    }
    return false;
  } catch {
    return true;
  }
};
const fileHash = (file) => createHash("sha256").update(fs.readFileSync(file)).digest("hex");

const writeEnv = (file, obj, header) =>
  fs.writeFileSync(file, `${header}\n` + Object.entries(obj).map(([k, v]) => `${k}=${v}`).join("\n") + "\n");

const postgresUp = (port) =>
  new Promise((resolve) => {
    const s = net.connect(port, "127.0.0.1");
    s.setTimeout(3000);
    s.on("connect", () => s.write(Buffer.from([0, 0, 0, 8, 4, 210, 22, 47]))); // SSLRequest
    s.on("data", () => (s.destroy(), resolve(true)));
    s.on("timeout", () => (s.destroy(), resolve(false)));
    s.on("error", () => resolve(false));
  });

const httpBody = (url) =>
  new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    const req = http.get(url, { timeout: 3000 }, (res) => {
      let bytes = 0;
      const chunks = [];

      res.on("data", (chunk) => {
        bytes += chunk.length;
        if (bytes > MAX_HTTP_BODY_BYTES) {
          res.destroy();
          req.destroy();
          finish(null);
          return;
        }
        chunks.push(chunk);
      });

      res.on("end", () =>
        finish({
          status: res.statusCode,
          body: Buffer.concat(chunks).toString("utf8"),
        })
      );
      res.on("error", () => finish(null));
    });

    req.on("error", () => finish(null));
    req.on("timeout", () => {
      req.destroy();
      finish(null);
    });
  });

const isMentorFrontend = (res) =>
  res?.status === 200 &&
  typeof res.body === "string" &&
  /<title>[^<]*(Mentor|Mentee)/i.test(res.body);

const waitFor = async (check, seconds, label) => {
  for (let i = 0; i < seconds; i += 2) {
    if (await check()) return true;
    if (i && i % 20 === 0) say(`      …still waiting for ${label} (${i}s)`);
    await new Promise((r) => setTimeout(r, 2000));
  }
  return false;
};

const openWindow = (title, cwd, command) =>
  spawn("cmd.exe", ["/c", "start", JSON.stringify(title), "cmd", "/k", command], {
    cwd,
    detached: true,
    stdio: "ignore",
    windowsVerbatimArguments: true,
  }).unref();

/* ================================================================ */
say("Mentor-Mentee local setup");
say(`  This repo : ${role}  (${dirs[role]})`);
say(`  Other repo: ${other}  (${dirs[other]})`);

/* 1. sibling repo */
step(1, `Checking the ${other} repo`);
if (!fs.existsSync(path.join(dirs[other], "package.json"))) {
  const url = spawnSync("git", ["remote", "get-url", "origin"], { cwd: here, encoding: "utf8" }).stdout.trim();
  if (!url) fail("Could not read this repo's git remote. Clone the repo with git first.");
  say(`  Cloning ${BRANCH[other]} into ${dirs[other]} …`);
  if (!run("git", ["clone", "-b", BRANCH[other], "--single-branch", `"${url}"`, `"${dirs[other]}"`]))
    fail(`git clone of ${BRANCH[other]} failed. Check you have access to the repository.`);
} else say("  Found.");

/* 1b. update both repos to the latest pushed code (never touches local changes) */
const gitOut = (r, args) => spawnSync("git", args, { cwd: dirs[r], encoding: "utf8" });
if (PULL) {
  for (const r of ["frontend", "backend"]) {
    const status = gitOut(r, ["status", "--porcelain", "--untracked-files=no"]);
    if (status.status !== 0) {
      say(`  ${r}: not a git checkout, skipping update`);
      continue;
    }
    if (status.stdout.trim()) {
      say(`  ${r}: has local changes, so it was NOT updated (commit or stash them to get the latest).`);
      continue;
    }
    const before = gitOut(r, ["rev-parse", "--short", "HEAD"]).stdout.trim();
    const pull = gitOut(r, ["pull", "--ff-only", "-q"]);
    const after = gitOut(r, ["rev-parse", "--short", "HEAD"]).stdout.trim();
    if (pull.status !== 0)
      say(`  ${r}: could not update (${(pull.stderr || "").trim().split(/\r?\n/)[0] || "git pull failed"}). Using current code ${after}.`);
    else say(before === after ? `  ${r}: already up to date (${after})` : `  ${r}: updated ${before} → ${after}`);
  }
} else say("  Skipping update (--no-pull).");

/* 2. dependencies */
step(2, "Installing dependencies (first run takes a few minutes)");
for (const r of ["backend", "frontend"]) {
  const nm = path.join(dirs[r], "node_modules");
  if (fs.existsSync(nm) && !ARGS.has("--reinstall") && !depsOutdated(dirs[r])) {
    say(`  ${r}: up to date`);
    continue;
  }
  if (fs.existsSync(nm)) {
    // Windows locks files of a running server, so npm ci would fail mid-way.
    const port = r === "backend" ? PORTS.api : PORTS.web;
    if ((await httpBody(`http://127.0.0.1:${port}/`)) || (await httpBody(`http://[::1]:${port}/`)))
      fail(`${r} packages changed. Close the "Mentor ${r}" window, then run this again.`);
  }
  say(`  ${r}: npm ci …`);
  const base = ["ci", "--no-audit", "--no-fund"];
  if (!run("npm", base, { cwd: dirs[r] })) {
    say(`  ${r}: npm registry unreachable, retrying via ${MIRROR} (package hashes are still verified) …`);
    if (!run("npm", [...base, `--registry=${MIRROR}`], { cwd: dirs[r] })) fail(`npm ci failed in ${r}.`);
  }
}

/* 4 (before prisma: generate reads the env). env files */
step(3, "Preparing configuration files");
const beEnvFile = path.join(dirs.backend, ".env");
const feEnvFile = path.join(dirs.frontend, ".env");
const tunnelFile = path.join(dirs.backend, ".env.tunnel");

if (!fs.existsSync(beEnvFile)) {
  say("  backend/.env not found: let's create it (ask the team for your dev database login).");
  const user = await ask("Dev database username");
  const pass = await ask("Dev database password", { secret: true });
  if (!user || !pass) fail("Database username and password are required.");
  const db = `postgresql://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@127.0.0.1:${PORTS.db}/mentor_mentee_dev?sslmode=disable&connection_limit=2`;
  writeEnv(
    beEnvFile,
    {
      NODE_ENV: "development",
      PORT: PORTS.api,
      CLIENT_URL: `http://localhost:${PORTS.web}`,
      DATABASE_URL: db,
      NEW_DATABASE_URL: db,
      JWT_SECRET: randomBytes(48).toString("hex"),
      JWT_EXPIRES: "1d",
      FILE_ACCESS_SECRET: randomBytes(48).toString("hex"),
      UPLOAD_ROOT: "./uploads",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      SMTP_HOST: "",
      SMTP_PORT: "",
      SMTP_USER: "",
      SMTP_PASS: "",
      SMTP_FROM: "",
      SMTP_SECURE: "false",
    },
    "# Local development only (generated by scripts/dev-setup.mjs). Never commit. Never use production values."
  );
  say("  ✔ backend/.env created");
} else say("  backend/.env exists (kept as is)");

if (!fs.existsSync(feEnvFile)) {
  writeEnv(feEnvFile, { VITE_API_URL: `http://localhost:${PORTS.api}/api`, VITE_SOCKET_URL: `http://localhost:${PORTS.api}` }, "# Local development only");
  say("  ✔ frontend/.env created");
} else say("  frontend/.env exists (kept as is)");

const dbUrl = readEnv(beEnvFile).NEW_DATABASE_URL || "";
if (!/@(127\.0\.0\.1|localhost):\d+\/mentor_mentee_dev\b/.test(dbUrl))
  say("  ⚠ backend/.env does not point at localhost/mentor_mentee_dev. Make sure it is NOT production.");

/* 3. prisma */
step(4, "Generating the Prisma client");
const generatedDir = path.join(dirs.backend, "src", "generated", "prisma-hod");
const schemaFile = path.join(dirs.backend, "prisma", "schema.hod.prisma");
const schemaMarker = path.join(generatedDir, ".schema-hash");
const schemaHash = fileHash(schemaFile);
const hasClient = fs.existsSync(generatedDir);
const knownHash = fs.existsSync(schemaMarker) ? fs.readFileSync(schemaMarker, "utf8").trim() : null;
if (hasClient && !ARGS.has("--reinstall") && (knownHash === schemaHash || knownHash === null)) {
  // knownHash === null: client generated before this check existed; remember the current schema.
  if (knownHash === null) fs.writeFileSync(schemaMarker, schemaHash);
  say("  Up to date.");
} else {
  if (hasClient && ((await httpBody(`http://127.0.0.1:${PORTS.api}/`)) || (await httpBody(`http://[::1]:${PORTS.api}/`))))
    fail('The database schema changed. Close the "Mentor backend" window, then run this again.');
  if (!run("npx", ["prisma", "generate", "--schema=prisma/schema.hod.prisma"], { cwd: dirs.backend, env: { ...process.env, NEW_DATABASE_URL: dbUrl } }))
    fail("prisma generate failed.");
  fs.writeFileSync(schemaMarker, schemaHash);
}

if (ARGS.has("--setup-only")) {
  say("\nSetup complete (--setup-only). Double-click start-mentor-mentee.bat to run.");
  process.exit(0);
}

/* 5. tunnel */
step(5, "Connecting to the dev database (SSH tunnel)");
if (await postgresUp(PORTS.db)) {
  say(`  ⚠ Port 127.0.0.1:${PORTS.db} is already responding (not started by this launcher).`);
  const trustExisting = await ask("Use this existing tunnel? (y/N)", { def: "N" });
  if (trustExisting.toLowerCase() !== "y") {
    fail(`Close the unknown process on port ${PORTS.db} and run this launcher again.`);
  }
} else {
  let t = readEnv(tunnelFile);
  if (!t.SSH_HOST || !t.SSH_USER || !t.SSH_KEY) {
    say("  First time only: SSH details for the dev server (ask the team).");
    const defKey = path.join(os.homedir(), ".ssh", "mentor_dev_ed25519");
    t = {
      SSH_HOST: await ask("Dev server address"),
      SSH_USER: await ask("SSH username", { def: "mentor-dev" }),
      SSH_KEY: await ask("Path to your SSH private key", { def: fs.existsSync(defKey) ? defKey : "" }),
    };
    if (!t.SSH_HOST || !t.SSH_USER || !t.SSH_KEY) fail("SSH server, username and key path are required.");
    writeEnv(tunnelFile, t, "# SSH tunnel settings for scripts/dev-setup.mjs (git-ignored)");
  }
  if (!fs.existsSync(t.SSH_KEY)) fail(`SSH key not found: ${t.SSH_KEY}`);
  openWindow(
    "Mentor DB tunnel - keep open",
    dirs.backend,
    `ssh -N -T -o ExitOnForwardFailure=yes -o IdentitiesOnly=yes -o ServerAliveInterval=30 -o ServerAliveCountMax=3 -i "${t.SSH_KEY}" -L 127.0.0.1:${PORTS.db}:127.0.0.1:${PORTS.db} ${t.SSH_USER}@${t.SSH_HOST}`
  );
  say('  A window "Mentor DB tunnel" opened. Type your SSH key passphrase THERE.');
  if (!(await waitFor(() => postgresUp(PORTS.db), 300, "the tunnel")))
    fail("The database tunnel did not come up within 5 minutes.");
  say("  ✔ Tunnel connected.");
}

/* 6. servers */
step(6, "Starting backend and frontend");
const api = await httpBody(`http://127.0.0.1:${PORTS.api}/`);
if (api?.body?.includes("Mentor-Mentee Backend")) say(`  Backend already running on :${PORTS.api}.`);
else if (api) fail(`Port ${PORTS.api} is used by another program. Close it and run again.`);
else {
  openWindow("Mentor backend", dirs.backend, "npm run dev");
  if (!(await waitFor(async () => (await httpBody(`http://127.0.0.1:${PORTS.api}/`))?.status === 200, 120, "the backend")))
    fail('Backend did not start. Check the "Mentor backend" window for the error.');
  say(`  ✔ Backend running: http://localhost:${PORTS.api}`);
}
// Same host name as the API, or the browser will not send the login cookie.
const WEB_URL = `http://localhost:${PORTS.web}`;
// Check IPv4 and IPv6 loopback: the source dev server may listen on ::1 only,
// the live preview on 127.0.0.1 only. Both could otherwise run at once on :5173.
const web =
  (await httpBody(`http://127.0.0.1:${PORTS.web}/`)) ||
  (await httpBody(`http://[::1]:${PORTS.web}/`));
if (web)
  say(`  Frontend already running on :${PORTS.web}. To switch mode${LIVE ? " or rebuild with the latest code" : ""}, close the "Mentor frontend" window and run this again.`);
else {
  openWindow(
    SNAPSHOT ? "Mentor frontend (LIVE production snapshot)" : LIVE ? "Mentor frontend (LIVE build of latest code)" : "Mentor frontend",
    dirs.frontend,
    SNAPSHOT
      ? "npm run dev:live"
      : LIVE
        ? // quotes keep && inside the new window's cmd, not the launcher's
          '"npx vite build && npx vite preview --config vite.live.config.js"'
        : `npm run dev -- --port ${PORTS.web} --strictPort`
  );
  if (!(await waitFor(async () => isMentorFrontend(await httpBody(`http://127.0.0.1:${PORTS.web}/`)), LIVE ? 240 : 120, "the frontend")))
    fail('Frontend did not start or did not pass verification. Check the "Mentor frontend" window for the error.');
  say(`  ✔ Frontend running: ${WEB_URL}${SNAPSHOT ? "  (frozen production snapshot)" : LIVE ? "  (production build of the latest code)" : ""}`);
}

if (!ARGS.has("--no-browser")) spawn("cmd.exe", ["/c", "start", "", `${WEB_URL}/login`], { detached: true, stdio: "ignore" }).unref();
say(`\nAll set → ${WEB_URL}/login${LIVE ? "  [LIVE mode]" : ""}`);
say("Keep the tunnel, backend and frontend windows open. Close them to stop.");
rl.close();
process.exit(0);
