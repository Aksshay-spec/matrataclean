// server/modules/auth/utils/jwt.ts
import jwt from "jsonwebtoken";
import { env } from "../../../config/env";
import type { AuthTokenPayload } from "../types/auth.types";

export const ACCESS_TOKEN_EXPIRES_IN = "15m";
export const REFRESH_TOKEN_EXPIRES_IN = "7d";
/** Same 7 days in milliseconds — used for the refresh token's DB `expiresAt`. */
export const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function signToken(
  payload: AuthTokenPayload,
  secret: string,
  expiresIn: typeof ACCESS_TOKEN_EXPIRES_IN | typeof REFRESH_TOKEN_EXPIRES_IN,
): string {
  // Only sign the fields we own, never extra claims (iat / exp) from a decoded token.
  return jwt.sign({ userId: payload.userId, role: payload.role }, secret, {
    expiresIn,
  });
}

/** Verifies the signature + expiry and checks the payload has the shape we expect. */
function verifyToken(token: string, secret: string): AuthTokenPayload {
  const decoded = jwt.verify(token, secret);

  if (
    typeof decoded === "string" ||
    typeof decoded.userId !== "string" ||
    typeof decoded.role !== "string"
  ) {
    throw new Error("Malformed token payload");
  }

  return {
    userId: decoded.userId,
    role: decoded.role as AuthTokenPayload["role"],
  };
}

export function generateAccessToken(payload: AuthTokenPayload): string {
  return signToken(payload, env.JWT_ACCESS_SECRET, ACCESS_TOKEN_EXPIRES_IN);
}

export function generateRefreshToken(payload: AuthTokenPayload): string {
  return signToken(payload, env.JWT_REFRESH_SECRET, REFRESH_TOKEN_EXPIRES_IN);
}

/** Throws if the token is invalid, expired or malformed. */
export function verifyAccessToken(token: string): AuthTokenPayload {
  return verifyToken(token, env.JWT_ACCESS_SECRET);
}

/** Throws if the token is invalid, expired or malformed. */
export function verifyRefreshToken(token: string): AuthTokenPayload {
  return verifyToken(token, env.JWT_REFRESH_SECRET);
}