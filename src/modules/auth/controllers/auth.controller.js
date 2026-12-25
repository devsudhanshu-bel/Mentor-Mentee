import jwt from "jsonwebtoken";

import AuthService from "../services/auth.service.js";
import { endSession, sessionKey } from "../../../utils/endedSessions.js";

const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/",
});

// Without maxAge the cookie ends when the browser closes ("Remember me" off).
const setSessionCookie = (res, token, remember) =>
  res.cookie("accessToken", token, {
    ...cookieOptions(),
    ...(remember
      ? { maxAge: jwt.decode(token).exp * 1000 - Date.now() }
      : {}),
  });

const disconnectSockets = (req, userId) =>
  req.app.get("io")?.in(`user:${userId}`).disconnectSockets(true);

class AuthController {
  // ========================================================
  // LOGIN
  // ========================================================

  login = async (req, res, next) => {
    try {
      const { identifier, password, remember } = req.body;

      // ====================================================
      // AUTHENTICATE
      // ====================================================

      const { token, user } = await AuthService.login(
        identifier,
        password,
        remember,
      );

      setSessionCookie(res, token, remember);

      // ====================================================
      // RESPONSE
      // ====================================================

      return res.status(200).json({
        success: true,

        message: "Login successful",

        data: { user },
      });
    } catch (error) {
      next(error);
    }
  };

  logout = async (req, res) => {
    const token = req.cookies?.accessToken;
    if (token) {
      await endSession(token);
      req.app.get("io")?.in(`session:${sessionKey(token)}`).disconnectSockets(true);
    }

    res.clearCookie("accessToken", cookieOptions());

    return res.status(200).json({
      success: true,
      message: "Logged out",
    });
  };

  // ========================================================
  // CHANGE PASSWORD
  // ========================================================

  changePassword = async (req, res, next) => {
    try {
      // ====================================================
      // AUTHENTICATION CHECK
      // ====================================================

      if (!req.user?.id) {
        return res.status(401).json({
          success: false,

          message: "Authentication required",
        });
      }

      // ====================================================
      // REQUEST BODY
      // ====================================================

      const { currentPassword, newPassword } = req.body;

      // ====================================================
      // CHANGE PASSWORD
      // ====================================================

      const response = await AuthService.changePassword(
        req.user.id,
        currentPassword,
        newPassword,
        req.rememberSession,
      );

      setSessionCookie(res, response.token, req.rememberSession);
      disconnectSockets(req, req.user.id);

      // ====================================================
      // RESPONSE
      // ====================================================

      return res.status(200).json({
        success: true,

        message: response.message,
      });
    } catch (error) {
      next(error);
    }
  };

  requestPasswordReset = async (req, res, next) => {
    try {
      const response = await AuthService.requestPasswordReset(req.body?.email);
      return res.status(200).json({
        success: true,
        message: response.message,
      });
    } catch (error) {
      next(error);
    }
  };

  requestMyPasswordReset = async (req, res, next) => {
    try {
      if (!req.user?.id) {
        return res.status(401).json({
          success: false,
          message: "Authentication required",
        });
      }

      if (!["ADMIN", "SYSTEM_ADMIN"].includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: "Only administrators can use this action",
        });
      }

      const response = await AuthService.requestPasswordResetForUser(req.user.id);
      return res.status(200).json({
        success: true,
        message: response.message,
      });
    } catch (error) {
      next(error);
    }
  };

  resetPassword = async (req, res, next) => {
    try {
      const response = await AuthService.resetPassword(
        req.body?.token,
        req.body?.newPassword,
      );

      disconnectSockets(req, response.userId);

      return res.status(200).json({
        success: true,
        message: response.message,
      });
    } catch (error) {
      next(error);
    }
  };

}

export default new AuthController();


