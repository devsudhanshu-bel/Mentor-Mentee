/**
 * Builds the Chrome Web Store upload zip.
 *
 *   node browser-extension/package-extension.mjs --app-origin https://mentor.example.edu
 *
 * Options
 *   --app-origin <url>   Live Mentor-Mentee address (https, origin only). Repeatable.
 *   --keep-localhost     Also keep the local test addresses (127.0.0.1:5173, localhost:5173).
 *   --version <x.y.z>    Override the version (must be higher than the last uploaded one).
 *
 * Output: frontend/extension-dist/mentor-mentee-portal-sync-<version>.zip
 * The source manifest.json is not changed.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const FILES = ["manifest.json", "background.js", "portal.js", "app.js", "icons/icon16.png", "icons/icon48.png", "icons/icon128.png"];
const LOCAL_MATCHES = ["http://127.0.0.1:5173/*", "http://localhost:5173/*"];

/* ---------- arguments ---------- */
const args = process.argv.slice(2);
const appOrigins = [];
let keepLocalhost = false;
let version = null;
for (let i = 0; i < args.length; i += 1) {
  if (args[i] === "--app-origin") appOrigins.push(args[(i += 1)]);
  else if (args[i] === "--keep-localhost") keepLocalhost = true;
  else if (args[i] === "--version") version = args[(i += 1)];
  else throw new Error(`Unknown option ${args[i]}`);
}

const appMatches = appOrigins.map((value) => {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`--app-origin ${value} is not a valid URL`);
  }
  if (url.protocol !== "https:") throw new Error(`--app-origin must use https (got ${value})`);
  if (url.pathname !== "/" || url.search || url.hash) throw new Error(`--app-origin must be an origin only, e.g. https://mentor.example.edu (got ${value})`);
  return `${url.origin}/*`;
});
if (keepLocalhost) appMatches.push(...LOCAL_MATCHES);
if (!appMatches.length) {
  throw new Error("Give your live Mentor-Mentee address: --app-origin https://your-domain (add --keep-localhost for testing).");
}

/* ---------- manifest ---------- */
const manifest = JSON.parse(fs.readFileSync(path.join(here, "manifest.json"), "utf8"));
if (version) {
  if (!/^\d+(\.\d+){0,3}$/.test(version)) throw new Error(`Invalid version ${version}`);
  manifest.version = version;
}
const appScript = manifest.content_scripts.find((entry) => entry.js.includes("app.js"));
appScript.matches = appMatches;
manifest.host_permissions = [
  ...manifest.host_permissions.filter((pattern) => pattern.includes("christuniversity.in")),
  ...appMatches,
];

/* ---------- zip (deflate, no dependencies) ---------- */
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const entries = FILES.map((name) => {
  const data =
    name === "manifest.json"
      ? Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`)
      : fs.readFileSync(path.join(here, name));
  return { name, data, crc: crc32(data), packed: zlib.deflateRawSync(data, { level: 9 }) };
});

const parts = [];
const central = [];
let offset = 0;
for (const entry of entries) {
  const nameBuf = Buffer.from(entry.name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0, 6);
  local.writeUInt16LE(8, 8); // deflate
  local.writeUInt32LE(0, 10); // time/date
  local.writeUInt32LE(entry.crc, 14);
  local.writeUInt32LE(entry.packed.length, 18);
  local.writeUInt32LE(entry.data.length, 22);
  local.writeUInt16LE(nameBuf.length, 26);
  local.writeUInt16LE(0, 28);
  parts.push(local, nameBuf, entry.packed);

  const dir = Buffer.alloc(46);
  dir.writeUInt32LE(0x02014b50, 0);
  dir.writeUInt16LE(20, 4);
  dir.writeUInt16LE(20, 6);
  dir.writeUInt16LE(0, 8);
  dir.writeUInt16LE(8, 10);
  dir.writeUInt32LE(0, 12);
  dir.writeUInt32LE(entry.crc, 16);
  dir.writeUInt32LE(entry.packed.length, 20);
  dir.writeUInt32LE(entry.data.length, 24);
  dir.writeUInt16LE(nameBuf.length, 28);
  dir.writeUInt32LE(offset, 42);
  central.push(dir, nameBuf);

  offset += local.length + nameBuf.length + entry.packed.length;
}
const centralBuf = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(entries.length, 8);
end.writeUInt16LE(entries.length, 10);
end.writeUInt32LE(centralBuf.length, 12);
end.writeUInt32LE(offset, 16);

const outDir = path.join(here, "..", "extension-dist");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, `mentor-mentee-portal-sync-${manifest.version}.zip`);
fs.writeFileSync(outFile, Buffer.concat([...parts, centralBuf, end]));

console.log(`Built ${outFile}`);
console.log(`  version     ${manifest.version}`);
console.log(`  app address ${appMatches.join(", ")}`);
console.log(`  files       ${FILES.join(", ")}`);
