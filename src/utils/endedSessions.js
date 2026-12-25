// Sessions ended by "Sign out", remembered until they would have expired anyway
// (8 hours at most), so a copied cookie stops working too. Kept in memory, and
// in the shared Redis when one is configured.
import { createHash } from "node:crypto";

import { verifyAccessToken } from "./jwt.js";
import { getCachedJson, setCachedJson } from "./upstashCache.js";

const ended = new Map(); // session key -> expiry in ms

export const sessionKey = (token) => createHash("sha256").update(String(token)).digest("hex");

const cacheKey = (key) => `security:ended-session:${key}`;

export const endSession = async (token) => {
  let expiresAt;
  try {
    expiresAt = verifyAccessToken(token).exp * 1000;
  } catch {
    return; // missing, forged or expired: nothing to end
  }

  const now = Date.now();
  for (const [key, expiry] of ended) if (expiry <= now) ended.delete(key);

  const key = sessionKey(token);
  ended.set(key, expiresAt);
  await setCachedJson(cacheKey(key), true, Math.max(1, Math.ceil((expiresAt - now) / 1000)));
};

export const isSessionEnded = async (token) => {
  const key = sessionKey(token);
  return ended.has(key) || (await getCachedJson(cacheKey(key))) === true;
};
