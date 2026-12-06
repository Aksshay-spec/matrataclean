// server/modules/auth/services/passwordReset.service.ts
import { prisma } from "../../../config/db";
import { env } from "../../../config/env";
import { logger } from "../../../shared/logger/logger";
import { AUTH_EVENTS } from "../../../shared/logger/events/auth.events";
import { mailProvider } from "../../../shared/notification/providers/mailProvider";
import { authErrors } from "../errors/auth.errors";
import {
  PASSWORD_RESET_EMAIL_SUBJECT,
  buildPasswordResetEmail,
} from "../templates/passwordResetEmail.template";
import { hashPassword } from "../utils/password";
import {
  RESET_TOKEN_TTL_MS,
  generateResetToken,
  hashResetToken,
} from "../utils/resetToken";

// ─────────────────────────────────────────────────────────────────────────────
// TESTING ONLY — the reset mail goes to DUMMY_EMAIL (from .env) for now.
// Set `DUMMY_EMAIL=you@example.com` in .env and restart the server.
//
// TO GO LIVE: delete DUMMY_EMAIL below and change `resolveResetMailRecipient()`
// to `return env.ADMIN_NOTIFICATION_EMAIL;`.
// ─────────────────────────────────────────────────────────────────────────────
function resolveResetMailRecipient(): string {
  return env.DUMMY_EMAIL; // live: env.ADMIN_NOTIFICATION_EMAIL
}

const FRONTEND_URL = (
  process.env.FRONTEND_URL || "http://localhost:5173"
).replace(/\/+$/, "");

/**
 * Admin password reset (forgot-password + reset-password).
 *
 * `requestPasswordReset` NEVER throws and never reveals whether the account
 * exists / is an admin, so the endpoint cannot be used to probe for accounts.
 */
class PasswordResetService {
  async requestPasswordReset(
    email: string,
    requestId?: string,
  ): Promise<void> {
    try {
      await this.sendResetLink(email, requestId);
    } catch (error) {
      // Swallow on purpose (see class comment) — but keep a trace in the logs.
      await this.logResetFailure(
        "Unexpected error while handling password reset request",
        requestId,
        { error: error instanceof Error ? error.message : String(error) },
      );
    }
  }

  async resetPassword(
    token: string,
    newPassword: string,
    requestId?: string,
  ): Promise<void> {
    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashResetToken(token) },
      include: { user: true },
    });

    if (
      !record ||
      record.usedAt ||
      record.expiresAt < new Date() ||
      record.user.role !== "ADMIN" ||
      !record.user.isActive
    ) {
      await this.logResetFailure(
        "Password reset failed — invalid or expired token",
        requestId,
      );
      throw authErrors.invalidResetToken();
    }

    const passwordHash = await hashPassword(newPassword);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash, mustResetPassword: false },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      // Sign the admin out everywhere.
      prisma.refreshToken.deleteMany({ where: { userId: record.userId } }),
    ]);

    await logger.logAudit({
      module: "AUTH",
      event: AUTH_EVENTS.PASSWORD_RESET_SUCCESS,
      message: "Admin password reset successfully",
      requestId,
      metadata: { userId: record.userId },
    });
  }

  // ───────────────────────────── private helpers ─────────────────────────────

  private async sendResetLink(
    email: string,
    requestId?: string,
  ): Promise<void> {
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || user.role !== "ADMIN" || !user.isActive) {
      await this.logResetFailure(
        "Password reset requested for non-admin / unknown account",
        requestId,
        { email },
      );
      return;
    }

    const recipient = resolveResetMailRecipient();
    if (!recipient) {
      await this.logResetFailure(
        "Password reset recipient email is not configured (DUMMY_EMAIL is missing in .env)",
        requestId,
        { userId: user.id },
      );
      return;
    }

    // Invalidate any earlier unused links, then issue a fresh one.
    await prisma.passwordResetToken.deleteMany({
      where: { userId: user.id, usedAt: null },
    });

    const rawToken = generateResetToken();
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash: hashResetToken(rawToken),
        expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      },
    });

    const html = buildPasswordResetEmail({
      adminEmail: user.email,
      resetLink: `${FRONTEND_URL}/reset-password?token=${rawToken}`,
      validForMinutes: RESET_TOKEN_TTL_MS / 60_000,
    });

    try {
      await mailProvider.send(recipient, PASSWORD_RESET_EMAIL_SUBJECT, html);
    } catch (error) {
      await this.logResetFailure("Failed to send password reset mail", requestId, {
        userId: user.id,
        error: error instanceof Error ? error.message : String(error),
      });
      return;
    }

    await logger.logAudit({
      module: "AUTH",
      event: AUTH_EVENTS.PASSWORD_RESET_REQUESTED,
      message: "Admin password reset link sent",
      requestId,
      metadata: { userId: user.id },
    });
  }

  private logResetFailure(
    message: string,
    requestId?: string,
    metadata?: Record<string, unknown>,
  ) {
    return logger.logFailed({
      module: "AUTH",
      event: AUTH_EVENTS.PASSWORD_RESET_FAILED,
      message,
      requestId,
      metadata,
    });
  }
}

export const passwordResetService = new PasswordResetService();