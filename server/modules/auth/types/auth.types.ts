// server/modules/auth/types/auth.types.ts
import type { UserRole } from "@prisma/client";

export interface LoginInput {
  email: string;
  password: string;
}

export interface RegisterInput {
  name: string;
  email?: string;
  phoneNumber?: string;
  password: string;
  role: UserRole;
}

/** What is stored inside the access / refresh JWTs (and set as `req.user`). */
export interface AuthTokenPayload {
  userId: string;
  role: UserRole;
}

/** The user object returned to the client after login / register. */
export interface AuthUser {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: Date | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokens {
  user: AuthUser;
}

export interface RefreshResponse {
  accessToken: string;
}