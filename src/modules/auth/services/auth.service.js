import hodPrisma from "../../../config/prisma.hod.js";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import StudentCredentialsEmailService from "../../../services/studentCredentialsEmail.service.js";

import ApiError from "../../../utils/ApiError.js";

import { comparePassword, hashPassword } from "../../../utils/hash.js";

import { generateAccessToken } from "../../../utils/jwt.js";

class AuthService {
  // ========================================================
  // LOGIN USER
  // ========================================================

  async login(identifier, password) {
    // ======================================================
    // VALIDATION
    // ======================================================

    if (!identifier || !password) {
      throw new ApiError(400, "Email and password are required");
    }

    // ======================================================
    // NORMALIZE EMAIL
    // ======================================================

    const normalizedEmail = identifier.trim().toLowerCase();

    // ======================================================
    // FIND USER ACCOUNT
    // ======================================================

    const user = await hodPrisma.user_accounts.findUnique({
      where: {
        email: normalizedEmail,
      },
    });

    if (!user) {
      throw new ApiError(401, "Invalid credentials");
    }

    // ======================================================
    // ACCOUNT STATUS
    // ======================================================

    if (!user.isActive) {
      throw new ApiError(403, "Your account has been disabled");
    }

    // ======================================================
    // PASSWORD EXISTENCE
    // ======================================================

    if (!user.password) {
      throw new ApiError(401, "Invalid credentials");
    }

    // ======================================================
    // VERIFY PASSWORD
    // ======================================================

    const isPasswordCorrect = await comparePassword(password, user.password);

    if (!isPasswordCorrect) {
      throw new ApiError(401, "Invalid credentials");
    }

    // ======================================================
    // UPDATE LAST LOGIN
    // ======================================================

    await hodPrisma.user_accounts.update({
      where: {
        id: user.id,
      },

      data: {
        lastLogin: new Date(),
      },
    });

    // ======================================================
    // GENERATE ACCESS TOKEN
    // ======================================================

    const token = generateAccessToken(user);

    // ======================================================
    // SAFE USER OBJECT
    // ======================================================

    const safeUser = {
      id: user.id,

      username: user.username,

      email: user.email,

      role: user.role,

      isActive: user.isActive,

      // ----------------------------------------------------
      // IMPORTANT
      // ----------------------------------------------------
      //
      // Imported students have:
      //
      // mustChangePassword = true
      //
      // Existing admin/mentor accounts normally have:
      //
      // mustChangePassword = false
      //
      // ----------------------------------------------------

      mustChangePassword: user.mustChangePassword,
    };

    // ======================================================
    // RESPONSE
    // ======================================================

    return {
      token,

      user: safeUser,
    };
  }

  // ========================================================
  // CHANGE PASSWORD
  // ========================================================

  async changePassword(userId, currentPassword, newPassword) {
    // ======================================================
    // VALIDATION
    // ======================================================

    if (!currentPassword || !newPassword) {
      throw new ApiError(400, "Current password and new password are required");
    }

    // ======================================================
    // PASSWORD LENGTH
    // ======================================================

    if (newPassword.length < 8) {
      throw new ApiError(
        400,
        "New password must contain at least 8 characters",
      );
    }

    // ======================================================
    // PASSWORD DIFFERENCE
    // ======================================================

    if (currentPassword === newPassword) {
      throw new ApiError(
        400,
        "New password must be different from the current password",
      );
    }

    // ======================================================
    // FIND USER
    // ======================================================

    const user = await hodPrisma.user_accounts.findUnique({
      where: {
        id: userId,
      },
    });

    if (!user) {
      throw new ApiError(404, "User account not found");
    }

    // ======================================================
    // ACCOUNT STATUS
    // ======================================================

    if (!user.isActive) {
      throw new ApiError(403, "Your account has been disabled");
    }

    // ======================================================
    // PASSWORD EXISTENCE
    // ======================================================

    if (!user.password) {
      throw new ApiError(
        400,
        "This account does not have a password configured",
      );
    }

    // ======================================================
    // VERIFY CURRENT PASSWORD
    // ======================================================

    const passwordMatches = await comparePassword(
      currentPassword,
      user.password,
    );

    if (!passwordMatches) {
      throw new ApiError(401, "Current password is incorrect");
    }

    // ======================================================
    // HASH NEW PASSWORD
    // ======================================================

    const hashedPassword = await hashPassword(newPassword);

    // ======================================================
    // UPDATE PASSWORD
    // ======================================================

    await hodPrisma.user_accounts.update({
      where: {
        id: user.id,
      },

      data: {
        password: hashedPassword,

        // --------------------------------------------------
        // IMPORTANT
        // --------------------------------------------------
        // The first-login requirement is now completed.
        // --------------------------------------------------

        mustChangePassword: false,

        updatedAt: new Date(),
      },
    });

    // ======================================================
    // RESPONSE
    // ======================================================

    return {
      message: "Password changed successfully",
    };
  }

  async requestPasswordReset(email) {
    const normalizedEmail = String(email || "").trim().toLowerCase();

    if (!normalizedEmail) {
      throw new ApiError(400, "Registered email is required");
    }

    const user = await hodPrisma.user_accounts.findUnique({
      where: { email: normalizedEmail },
    });

    if (user?.isActive && user.email) {
      await this.issuePasswordReset(user);
    }

    // Same response whether or not the account exists.
    return {
      message: "If an active account exists for this email, a password reset link has been sent.",
    };
  }

  async requestPasswordResetForUser(userId) {
    const user = await hodPrisma.user_accounts.findUnique({
      where: { id: userId },
    });

    if (!user || !user.isActive || !user.email) {
      throw new ApiError(400, "Your account does not have an active registered email address");
    }

    await this.issuePasswordReset(user);

    return {
      message: "If your account has a registered email, a password reset link has been sent.",
    };
  }

  async issuePasswordReset(user) {
    const clientUrl = String(process.env.CLIENT_URL || "").split(",")[0].trim();

    if (!clientUrl) {
      console.error("Password reset email not sent: CLIENT_URL is not configured.");
      return;
    }

    const now = new Date();
    const recentRequest = await hodPrisma.otp_verifications.findFirst({
      where: {
        userAccountId: user.id,
        purpose: "PASSWORD_RESET",
        createdAt: { gt: new Date(now.getTime() - 60 * 1000) },
      },
    });

    // Avoid repeatedly sending reset emails for the same account.
    if (recentRequest) return;

    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);

    await hodPrisma.$transaction(async (tx) => {
      await tx.otp_verifications.updateMany({
        where: {
          userAccountId: user.id,
          purpose: "PASSWORD_RESET",
          verifiedAt: null,
        },
        data: { verifiedAt: now },
      });

      await tx.otp_verifications.create({
        data: {
          id: randomUUID(),
          userAccountId: user.id,
          otpHash: tokenHash,
          purpose: "PASSWORD_RESET",
          expiresAt,
        },
      });
    });

    const resetUrl = new URL("/forgot-password", clientUrl);
    resetUrl.searchParams.set("token", rawToken);

    try {
      await StudentCredentialsEmailService.sendPasswordResetLink({
        email: user.email,
        fullName: user.username,
        resetUrl: resetUrl.toString(),
      });
    } catch (error) {
      await hodPrisma.otp_verifications.updateMany({
        where: { otpHash: tokenHash, verifiedAt: null },
        data: { verifiedAt: new Date() },
      });
      console.error("Password reset email delivery failed:", error.message);
    }
  }

  async resetPassword(token, newPassword) {
    if (!token || !newPassword) {
      throw new ApiError(400, "Reset token and new password are required");
    }

    if (typeof newPassword !== "string" || newPassword.length < 8) {
      throw new ApiError(400, "New password must contain at least 8 characters");
    }

    if (newPassword.length > 128) {
      throw new ApiError(400, "New password is too long");
    }

    const tokenHash = createHash("sha256").update(String(token)).digest("hex");
    const hashedPassword = await hashPassword(newPassword);
    const now = new Date();

    await hodPrisma.$transaction(async (tx) => {
      const record = await tx.otp_verifications.findFirst({
        where: {
          otpHash: tokenHash,
          purpose: "PASSWORD_RESET",
          verifiedAt: null,
          expiresAt: { gt: now },
        },
        include: { user_accounts: true },
      });

      if (!record || !record.user_accounts?.isActive) {
        throw new ApiError(400, "This password reset link is invalid or expired");
      }

      const claimed = await tx.otp_verifications.updateMany({
        where: {
          id: record.id,
          verifiedAt: null,
          expiresAt: { gt: now },
        },
        data: { verifiedAt: now },
      });

      if (claimed.count !== 1) {
        throw new ApiError(400, "This password reset link has already been used or expired");
      }

      await tx.user_accounts.update({
        where: { id: record.userAccountId },
        data: {
          password: hashedPassword,
          mustChangePassword: false,
          updatedAt: now,
        },
      });

      // Invalidate any other outstanding password-reset links.
      await tx.otp_verifications.updateMany({
        where: {
          userAccountId: record.userAccountId,
          purpose: "PASSWORD_RESET",
          verifiedAt: null,
        },
        data: { verifiedAt: now },
      });
    });

    return { message: "Password reset successfully. You can now sign in." };
  }

}

export default new AuthService();
