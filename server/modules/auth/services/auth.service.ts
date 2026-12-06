// server/modules/auth/services/auth.service.ts
import { randomUUID } from "crypto";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { AUTH_EVENTS } from "../../../shared/logger/events/auth.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import type { HttpError } from "../../../shared/errors/HttpError";
import type {
  AuthResponse,
  AuthTokenPayload,
  AuthTokens,
  LoginInput,
  RefreshResponse,
  RegisterInput,
} from "../types/auth.types";
import { authErrors } from "../errors/auth.errors";
import {
  REFRESH_TOKEN_TTL_MS,
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from "../utils/jwt";
import { hashPassword, verifyPassword } from "../utils/password";
import { toAuthUser } from "../utils/authUser.mapper";

/** Prisma "unique constraint failed" (duplicate email / phone number). */
function isUniqueConstraintError(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === "P2002";
}

/**
 * Register, login, token refresh, logout and "who am I".
 * Password-reset lives in `passwordReset.service.ts`.
 */
class AuthService {
  async register(
    payload: RegisterInput,
    requestId?: string,
  ): Promise<AuthResponse> {
    const id = randomUUID();
    const passwordHash = await hashPassword(payload.password);

    let user;
    try {
      user = await prisma.user.create({
        data: {
          id,
          displayCode: generateDisplayCode(id, "USR"),
          name: payload.name,
          email: payload.email,
          phoneNumber: payload.phoneNumber,
          passwordHash,
          role: payload.role,
        },
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw authErrors.duplicateAccount();
      }
      throw error;
    }

    const tokens = await this.issueTokens({ userId: user.id, role: user.role });

    await logger.logSuccess({
      module: "AUTH",
      event: AUTH_EVENTS.LOGIN_SUCCESS,
      message: "User Registered Successfully",
      requestId,
      metadata: { userId: user.id, role: user.role },
    });

    return { user: toAuthUser(user), ...tokens };
  }

  async login(payload: LoginInput, requestId?: string): Promise<AuthResponse> {
    const user = await prisma.user.findUnique({
      where: { email: payload.email },
    });

    if (!user || !user.passwordHash) {
      throw await this.loginFailure(
        "User not found",
        authErrors.invalidCredentials(),
        requestId,
        { email: payload.email },
      );
    }

    // Bank accounts are records only — they never get a login. Same generic
    // error as a wrong password so we don't reveal that the account exists.
    if (user.role === "BANK") {
      throw await this.loginFailure(
        "Bank accounts cannot log in",
        authErrors.invalidCredentials(),
        requestId,
        { userId: user.id },
      );
    }

    // Check the password BEFORE telling the caller anything about the
    // account's state (inactive / pending), so those messages are only shown
    // to someone who actually knows the password.
    const isValid = await verifyPassword(payload.password, user.passwordHash);
    if (!isValid) {
      throw await this.loginFailure(
        "Wrong password",
        authErrors.invalidCredentials(),
        requestId,
        { userId: user.id },
      );
    }

    if (!user.isActive) {
      throw await this.loginFailure(
        "Account inactive",
        authErrors.accountInactive(),
        requestId,
        { userId: user.id },
      );
    }

    if (user.role === "CENTER") {
      await this.assertCenterCanLogin(user.id, requestId);
    }

    // Reached only when every check above has passed.
    const loggedInUser = await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const tokens = await this.issueTokens({
      userId: loggedInUser.id,
      role: loggedInUser.role,
    });

    await logger.logSuccess({
      module: "AUTH",
      event: AUTH_EVENTS.LOGIN_SUCCESS,
      message: "User Logged In Successfully",
      requestId,
      metadata: { userId: loggedInUser.id, role: loggedInUser.role },
    });

    return { user: toAuthUser(loggedInUser), ...tokens };
  }

  async refreshAccessToken(
    token: string,
    requestId?: string,
  ): Promise<RefreshResponse> {
    let decoded: AuthTokenPayload;
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      throw authErrors.invalidRefreshToken();
    }

    const stored = await prisma.refreshToken.findFirst({
      where: {
        token,
        userId: decoded.userId,
        isRevoked: false,
        expiresAt: { gt: new Date() },
      },
    });

    if (!stored) {
      throw authErrors.invalidRefreshToken();
    }

    const accessToken = generateAccessToken({
      userId: decoded.userId,
      role: decoded.role,
    });

    await logger.logSuccess({
      module: "AUTH",
      event: AUTH_EVENTS.REFRESH_TOKEN,
      message: "Access Token Refreshed",
      requestId,
      metadata: { userId: decoded.userId },
    });

    return { accessToken };
  }

  /** Logout = delete the refresh token from the DB. */
  async logout(token: string, requestId?: string): Promise<void> {
    const deleted = await prisma.refreshToken.deleteMany({ where: { token } });

    await logger.logAudit({
      module: "AUTH",
      event: AUTH_EVENTS.LOGOUT,
      message: "User Logged Out",
      requestId,
      metadata: { deletedTokens: deleted.count },
    });
  }

  async getMe(userId: string) {
    return prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        displayCode: true,
        name: true,
        email: true,
        phoneNumber: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
    });
  }

  // ───────────────────────────── private helpers ─────────────────────────────

  /** Creates an access + refresh token pair and stores the refresh token. */
  private async issueTokens(payload: AuthTokenPayload): Promise<AuthTokens> {
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);

    await prisma.refreshToken.create({
      data: {
        userId: payload.userId,
        token: refreshToken,
        expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
      },
    });

    return { accessToken, refreshToken };
  }

  /** Centers must be approved (not PENDING) and not suspended / inactive. */
  private async assertCenterCanLogin(
    userId: string,
    requestId?: string,
  ): Promise<void> {
    const center = await prisma.center.findUnique({ where: { userId } });
    if (!center) return;

    if (center.status === "PENDING") {
      throw await this.loginFailure(
        "Center pending approval",
        authErrors.accountPending(),
        requestId,
        { userId, centerId: center.id },
      );
    }

    if (center.status === "SUSPENDED" || center.status === "INACTIVE") {
      throw await this.loginFailure(
        "Center suspended/inactive",
        authErrors.accountInactive(),
        requestId,
        { userId, centerId: center.id },
      );
    }
  }

  /** Logs a failed login and returns the error for the caller to throw. */
  private async loginFailure(
    reason: string,
    error: HttpError,
    requestId: string | undefined,
    metadata: Record<string, unknown>,
  ): Promise<HttpError> {
    await logger.logFailed({
      module: "AUTH",
      event: AUTH_EVENTS.LOGIN_FAILED,
      message: `Login Failed — ${reason}`,
      requestId,
      metadata,
    });
    return error;
  }
}

export const authService = new AuthService();