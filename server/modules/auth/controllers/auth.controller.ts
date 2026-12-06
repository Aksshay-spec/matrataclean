// server/modules/auth/controllers/auth.controller.ts
import type { Request, Response } from "express";
import {
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
} from "../validators/auth.validator";
import { authService } from "../services/auth.service";
import { passwordResetService } from "../services/passwordReset.service";
import { authErrors } from "../errors/auth.errors";

/**
 * Thin HTTP layer: validate the body, call a service, send the response.
 *
 * There is no try/catch here on purpose. Express 5 forwards anything thrown
 * (validation errors, `authErrors.*`, unexpected errors) to the global
 * `errorHandler`, which builds the error response.
 */
class AuthController {
  async register(req: Request, res: Response) {
    const payload = registerSchema.parse(req.body);
    const result = await authService.register(payload, req.requestId);

    return res.status(201).json({
      success: true,
      message: "User registered successfully.",
      data: result,
    });
  }

  async login(req: Request, res: Response) {
    const payload = loginSchema.parse(req.body);
    const result = await authService.login(payload, req.requestId);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data: result,
    });
  }

  async refresh(req: Request, res: Response) {
    const { refreshToken } = refreshTokenSchema.parse(req.body);
    const result = await authService.refreshAccessToken(
      refreshToken,
      req.requestId,
    );

    return res.status(200).json({ success: true, data: result });
  }

  async logout(req: Request, res: Response) {
    const { refreshToken } = refreshTokenSchema.parse(req.body);
    await authService.logout(refreshToken, req.requestId);

    return res
      .status(200)
      .json({ success: true, message: "Logged out successfully." });
  }

  async forgotPassword(req: Request, res: Response) {
    const { email } = forgotPasswordSchema.parse(req.body);

    // Never throws and always gives the same answer, so callers can't tell
    // whether the e-mail belongs to an admin account.
    await passwordResetService.requestPasswordReset(email, req.requestId);

    return res.status(200).json({
      success: true,
      message:
        "If this is a registered admin account, a password reset link has been sent to the admin email.",
    });
  }

  async resetPassword(req: Request, res: Response) {
    const { token, password } = resetPasswordSchema.parse(req.body);
    await passwordResetService.resetPassword(token, password, req.requestId);

    return res.status(200).json({
      success: true,
      message: "Password reset successfully. Please sign in.",
    });
  }

  async getMe(req: Request, res: Response) {
    const user = await authService.getMe(req.user!.userId);
    if (!user) {
      throw authErrors.userNotFound();
    }

    return res.status(200).json({ success: true, data: user });
  }
}

export const authController = new AuthController();