//src/types/auth.ts
export type UserRole = "ADMIN" | "AGENT" | "SUB_AGENT" | "CENTER" | "BANK";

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