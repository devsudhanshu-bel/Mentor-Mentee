import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import jwt from "jsonwebtoken";

const DEFAULT_SESSION_SECONDS = 8 * 60 * 60;
const MAX_SESSION_SECONDS = 8 * 60 * 60;

function parseDurationSeconds(value) {
  if (value == null || String(value).trim() === "") return DEFAULT_SESSION_SECONDS;

  const match = String(value).trim().match(/^(\d+)\s*(s|sec|secs|second|seconds|m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days)?$/i);
  if (!match) throw new Error("JWT_EXPIRES must be a positive duration such as 30m or 8h.");

  const amount = Number(match[1]);
  const unit = (match[2] || "s").toLowerCase();
  const multiplier = unit.startsWith("d") ? 86400 : unit.startsWith("h") ? 3600 : unit.startsWith("m") ? 60 : 1;
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error("JWT_EXPIRES must be a positive duration.");
  }

  return Math.min(amount * multiplier, MAX_SESSION_SECONDS);
}

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET must be configured before authentication can run.");
  }
  return process.env.JWT_SECRET;
}

export const createSessionVersion = (passwordHash) =>
  createHmac("sha256", getJwtSecret())
    .update(String(passwordHash || ""))
    .digest("hex");

export const matchesSessionVersion = (tokenVersion, passwordHash) => {
  if (typeof tokenVersion !== "string") return false;
  const expected = Buffer.from(createSessionVersion(passwordHash), "hex");
  const received = Buffer.from(tokenVersion, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
};

// Checked once at startup so a bad configuration stops the server immediately.
export const assertJwtConfig = () => {
  if (Buffer.byteLength(getJwtSecret(), "utf8") < 32) {
    throw new Error("JWT_SECRET must be at least 32 bytes long.");
  }

  parseDurationSeconds(process.env.JWT_EXPIRES);
};

/** Generate an access token with a bounded absolute lifetime. */
export const generateAccessToken = (user, remember = false) => {
  const secret = getJwtSecret();
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      role: user.role,
      sv: createSessionVersion(user.password),
      remember,
    },
    secret,
    // The id keeps two sign-ins in the same second apart, so each can be ended alone.
    { expiresIn: parseDurationSeconds(process.env.JWT_EXPIRES), jwtid: randomUUID() },
  );
};

export const verifyAccessToken = (token) => jwt.verify(token, getJwtSecret());
