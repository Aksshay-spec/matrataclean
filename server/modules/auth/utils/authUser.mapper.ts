// server/modules/auth/utils/authUser.mapper.ts
import type { User } from "@prisma/client";
import type { AuthUser } from "../types/auth.types";

/** Picks the fields of a DB user that are safe to send to the client. */
export function toAuthUser(user: User): AuthUser {
  return {
    id: user.id,
    displayCode: user.displayCode,
    name: user.name,
    email: user.email,
    phoneNumber: user.phoneNumber,
    role: user.role,
    isActive: user.isActive,
    lastLoginAt: user.lastLoginAt,
  };
}