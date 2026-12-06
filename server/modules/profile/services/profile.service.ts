// server/modules/profile/services/profile.service.ts
import bcrypt from "bcrypt";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { PROFILE_EVENTS } from "../../../shared/logger/events/profile.events";
import type {
  ProfileResponse,
  UpdateProfileInput,
} from "../types/profile.types";

/**
 * Fields shared by both getMyProfile() and updateMyProfile() so the two
 * stay in sync automatically — one place to add/remove a profile field.
 */
const PROFILE_SELECT = {
  id: true,
  displayCode: true,
  name: true,
  email: true,
  phoneNumber: true,
  role: true,
  passwordHash: true,
  address: true,
  state: true,
  city: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

type RawProfileRow = {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  role: ProfileResponse["role"];
  passwordHash: string | null;
  address: string | null;
  state: string | null;
  city: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Strips passwordHash out of the raw Prisma row and replaces it with a
 * safe `hasPassword` boolean — this is the ONLY place a passwordHash
 * value is allowed to be touched in this module.
 */
function toProfileResponse(row: RawProfileRow): ProfileResponse {
  const { passwordHash, ...rest } = row;
  return {
    ...rest,
    hasPassword: Boolean(passwordHash),
  };
}

class ProfileService {
  /**
   * Role-agnostic "my profile" fetch — works identically for
   * ADMIN / AGENT / SUB_AGENT / CENTER since it's keyed on the
   * caller's own userId (same pattern as donorService.getDonorsByCreatorId).
   */
  async getMyProfile(userId: string): Promise<ProfileResponse | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: PROFILE_SELECT,
    });

    if (!user) return null;

    return toProfileResponse(user);
  }

  /**
   * Updates phoneNumber / password / address / state / city.
   *
   * - phoneNumber: only touched when a non-empty value is supplied.
   * - password: only touched when a non-empty value is supplied — it is
   *   hashed here (never stored/logged in plain text) and never echoed
   *   back to the client.
   * - address / state / city: only touched when supplied.
   *
   * Every other field on the User model (displayCode, name, email, role)
   * is intentionally left untouched here.
   */
  async updateMyProfile(
    userId: string,
    payload: UpdateProfileInput,
    requestId?: string,
  ): Promise<ProfileResponse> {
    const data: Record<string, unknown> = {
      address: payload.address,
      state: payload.state,
      city: payload.city,
    };

    if (payload.phoneNumber) {
      data.phoneNumber = payload.phoneNumber;
    }

    if (payload.password) {
      data.passwordHash = await bcrypt.hash(payload.password, 12);
    }

    const user = await prisma.user.update({
      where: { id: userId },
      data,
      select: PROFILE_SELECT,
    });

    await logger.logSuccess({
      module: "PROFILE",
      event: PROFILE_EVENTS.PROFILE_UPDATED,
      message: "Profile updated successfully",
      requestId,
      metadata: {
        userId,
        phoneNumberChanged: Boolean(payload.phoneNumber),
        passwordChanged: Boolean(payload.password),
      },
    });

    return toProfileResponse(user);
  }
}

export const profileService = new ProfileService();
