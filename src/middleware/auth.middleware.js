import jwt from "jsonwebtoken";

import hodPrisma from "../config/prisma.hod.js";

import ApiError from "../utils/ApiError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { matchesSessionVersion } from "../utils/jwt.js";
import { NFA_ONLY_ROLES } from "../shared/constants.js";

// Resolves a session token to its account. Shared by the API and Socket.IO.
export const resolveSession = async (token) => {
  if (!token) {
    throw new ApiError(401, "Access token is missing");
  }

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new ApiError(401, "Invalid or expired token");
  }

  if (!decoded?.id) {
    throw new ApiError(401, "Invalid authentication token");
  }

  const user = await hodPrisma.user_accounts.findUnique({
    where: {
      id: decoded.id,
    },
  });

  if (!user) {
    throw new ApiError(401, "User not found");
  }

  if (!user.isActive) {
    throw new ApiError(403, "Your account has been disabled");
  }

  if (!user.password || !matchesSessionVersion(decoded.sv, user.password)) {
    throw new ApiError(401, "Your session has expired. Please sign in again.");
  }

  // Student accounts were created with a shared default password, so knowing it
  // proves nothing: only the emailed reset link can activate them.
  if (user.role === "STUDENT" && user.mustChangePassword) {
    throw new ApiError(401, "Use Forgot Password to set your own password.");
  }

  const { password, ...safeUser } = user;

  return { user: safeUser, remember: decoded.remember === true };
};

export const authenticate = asyncHandler(async (req, res, next) => {
  // Already authenticated earlier in this request (stacked routers): skip the
  // repeat database lookup. req.user is only ever set by this middleware.
  if (req.user) {
    return next();
  }

  const { user, remember } = await resolveSession(req.cookies?.accessToken);

  if (
    user.mustChangePassword &&
    req.originalUrl.split("?")[0] !== "/api/auth/change-password"
  ) {
    throw new ApiError(403, "Change your temporary password before accessing the portal.");
  }

  if (
    NFA_ONLY_ROLES.includes(user.role) &&
    !/^\/api\/(nfa|auth)(\/|$)/.test(req.originalUrl.split("?")[0])
  ) {
    throw new ApiError(403, "This account can only access NFA approvals.");
  }

  req.user = user;
  req.rememberSession = remember;

  next();
});

