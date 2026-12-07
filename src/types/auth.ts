// src/types/auth.ts

export type UserRole = "ADMIN" | "AGENT" | "SUB_AGENT" | "CENTER" | "BANK";

/** The logged-in user, exactly as the backend sends it. */
export type AuthUser = {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  role: UserRole;
  isActive: boolean;
  lastLoginAt: string | null;
};

/** Response of POST /auth/login. */
export type LoginResponse = {
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
};