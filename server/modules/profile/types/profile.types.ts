// server/modules/profile/types/profile.types.ts
import type { UserRole } from "@prisma/client";

/**
 * Shape returned to the client for "my profile".
 *
 * IMPORTANT: the raw `passwordHash` is NEVER sent to the client. We only
 * expose a `hasPassword` boolean so the UI can render a masked password
 * field without ever leaking the hash.
 */
export interface ProfileResponse {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  role: UserRole;
  hasPassword: boolean;
  address: string | null;
  state: string | null;
  city: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Editable fields on the profile page:
 * phoneNumber, password, address, state, city.
 *
 * displayCode, name, email and role are intentionally excluded here —
 * they remain read-only on this endpoint.
 */
export interface UpdateProfileInput {
  phoneNumber?: string;
  password?: string;
  address?: string;
  state?: string;
  city?: string;
}