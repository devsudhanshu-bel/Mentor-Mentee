import express from "express";

import AuthController from "../controllers/auth.controller.js";
import { validateLogin } from "../validators/auth.validator.js";
import { authenticate } from "../../../middleware/auth.middleware.js";
import {
  loginAttemptRateLimit,
  passwordResetCompletionRateLimit,
  passwordResetRequestRateLimit,
} from "../../../middleware/authRateLimit.middleware.js";

import {
  loginIpLimiter,
  resetIpLimiter,
} from "../../../middleware/rateLimit.middleware.js";

const router = express.Router();

router.post(
  "/login",
  loginIpLimiter,
  loginAttemptRateLimit,
  validateLogin,
  AuthController.login,
);

router.post("/logout", AuthController.logout);

router.post(
  "/password-reset/request",
  resetIpLimiter,
  passwordResetRequestRateLimit,
  AuthController.requestPasswordReset,
);
router.post(
  "/password-reset/complete",
  resetIpLimiter,
  passwordResetCompletionRateLimit,
  AuthController.resetPassword,
);

// Admin Profile: send a reset link to the authenticated admin's own email.
router.post(
  "/password-reset/request-me",
  authenticate,
  AuthController.requestMyPasswordReset,
);

// Protected endpoint; first-login users are allowed to use this route only.
router.post("/change-password", authenticate, AuthController.changePassword);

export default router;
