import { rateLimit } from "express-rate-limit";

const limiter = (minutes, limit, options = {}) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: "Too many attempts. Please wait a while and try again.",
    },
    ...options,
  });

// Per-IP only; per-account limits are in authRateLimit.middleware.js.
// Per-IP limits are high on purpose: a whole campus can share one address.
export const loginIpLimiter = limiter(15, 300, {
  skipSuccessfulRequests: true,
});

export const resetIpLimiter = limiter(15, 1000);
