import bcrypt from "bcrypt";

import ApiError from "./ApiError.js";

const SALT_ROUNDS = 10;

export const assertValidNewPassword = (password) => {
  if (typeof password !== "string" || password.length < 8) {
    throw new ApiError(400, "New password must contain at least 8 characters");
  }

  // bcrypt ignores everything after 72 bytes.
  if (Buffer.byteLength(password, "utf8") > 72) {
    throw new ApiError(400, "New password is too long");
  }
};

/**
 * Hash Password
 */
export const hashPassword = async (password) => {
  return await bcrypt.hash(password, SALT_ROUNDS);
};

/**
 * Compare Password
 */
export const comparePassword = async (password, hashedPassword) => {
  return await bcrypt.compare(password, hashedPassword);
};