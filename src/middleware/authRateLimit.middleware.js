import { createHash } from "node:crypto";
import {
  deleteFixedWindowCounter,
  incrementFixedWindowCounter,
} from "../utils/upstashCache.js";

const localWindows = new Map();
const CLEANUP_THRESHOLD = 10_000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getSubject(req, field) {
  const value = req.body?.[field];
  const normalized = typeof value === "string" ? value.trim().toLowerCase() : "";
  return normalized || `invalid:${req.socket?.remoteAddress || "unknown"}`;
}

function incrementLocal(key, windowSeconds) {
  const now = Date.now();
  let entry = localWindows.get(key);
  if (!entry || entry.resetAt <= now) {
    entry = { count: 0, resetAt: now + windowSeconds * 1000 };
  }
  entry.count += 1;
  localWindows.set(key, entry);

  if (localWindows.size > CLEANUP_THRESHOLD) {
    for (const [entryKey, value] of localWindows) {
      if (value.resetAt <= now) localWindows.delete(entryKey);
    }
  }

  return {
    count: entry.count,
    ttl: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
  };
}

function createAttemptLimiter({
  namespace,
  field,
  limit,
  windowSeconds,
  clearOnSuccess = false,
  validateEmail = false,
}) {
  return async (req, res, next) => {
    const rawValue = req.body?.[field];
    const normalized =
      typeof rawValue === "string" ? rawValue.trim().toLowerCase() : "";

    if (validateEmail) {
      if (!normalized || !EMAIL_PATTERN.test(normalized)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address.",
        });
      }
      req.body[field] = normalized;
    }

    const digest = createHash("sha256")
      .update(normalized || getSubject(req, field))
      .digest("hex");
    const key = `security:auth-limit:${namespace}:${digest}`;

    let result = await incrementFixedWindowCounter(key, windowSeconds);
    if (!result) result = incrementLocal(key, windowSeconds);

    res.setHeader("RateLimit-Limit", String(limit));
    res.setHeader("RateLimit-Remaining", String(Math.max(0, limit - result.count)));
    res.setHeader("RateLimit-Reset", String(result.ttl));

    if (result.count > limit) {
      res.setHeader("Retry-After", String(result.ttl));
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please wait before trying again.",
      });
    }

    if (clearOnSuccess) {
      res.once("finish", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          localWindows.delete(key);
          void deleteFixedWindowCounter(key);
        }
      });
    }

    return next();
  };
}

export const loginAttemptRateLimit = createAttemptLimiter({
  namespace: "login",
  field: "identifier",
  limit: 8,
  windowSeconds: 15 * 60,
  clearOnSuccess: true,
});

export const passwordResetRequestRateLimit = createAttemptLimiter({
  namespace: "password-reset-request",
  field: "email",
  limit: 3,
  windowSeconds: 60 * 60,
  validateEmail: true,
});

export const passwordResetCompletionRateLimit = createAttemptLimiter({
  namespace: "password-reset-completion",
  field: "token",
  limit: 10,
  windowSeconds: 60 * 60,
  clearOnSuccess: true,
});