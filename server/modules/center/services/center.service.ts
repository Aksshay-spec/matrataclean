// server/modules/center/services/center.service.ts
//
// Centers are stored twice, with the SAME id: a `Center` row (clinic details,
// status, pricing rules) and a mirrored `User` row (role CENTER) that lets the
// center log in through the normal /auth/login flow. Every write below keeps
// the two in step inside one transaction.
import { randomUUID } from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { CENTER_EVENTS } from "../../../shared/logger/events/center.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import {
  isForeignKeyConstraintError,
  isRecordNotFoundError,
  isUniqueConstraintError,
} from "../../../shared/utils/prismaErrors";
import { hashPassword } from "../../auth/utils/password";
import { CENTER_INCLUDE } from "../constants/center.constants";
import { centerErrors } from "../errors/center.errors";
import type {
  CenterDirectoryEntry,
  CenterStatus,
  CenterWithBusinessRule,
  CreateCenterInput,
  UpdateCenterInput,
} from "../types/center.types";
import { toCenterDirectoryEntry } from "../utils/centerDirectory.mapper";
import { notifyCenterCreated } from "./centerNotifications";

/**
 * Only an ACTIVE center may log in. (Auth also checks the center's status, so
 * this just keeps the mirrored User's `isActive` flag consistent with it.)
 */
const canLogIn = (status: CenterStatus) => status === "ACTIVE";

/** The mirrored User fields that follow an edit of the center. */
function toUserAccountUpdate(
  changes: UpdateCenterInput,
  passwordHash: string | undefined,
): Prisma.UserUpdateManyMutationInput {
  return {
    ...(changes.centerName !== undefined && { name: changes.centerName }),
    ...(changes.email !== undefined && { email: changes.email }),
    ...(changes.mobileNumber !== undefined && {
      phoneNumber: changes.mobileNumber,
    }),
    ...(passwordHash !== undefined && { passwordHash }),
    ...(changes.status !== undefined && { isActive: canLogIn(changes.status) }),
  };
}

class CenterService {
  /** Creates the center, its login account and (optionally) its business rule. */
  async createCenter(
    payload: CreateCenterInput,
    requestId?: string,
  ): Promise<CenterWithBusinessRule> {
    if (!payload.password) {
      throw new Error("A password is required to create a center.");
    }

    const id = randomUUID();
    const displayCode = generateDisplayCode(id, "CENTER");
    const passwordHash = await hashPassword(payload.password);
    const { businessRule } = payload;

    let center;
    try {
      center = await prisma.$transaction(async (tx) => {
        // The User comes first: the Center points at it.
        await tx.user.create({
          data: {
            id,
            displayCode,
            name: payload.centerName,
            email: payload.email,
            phoneNumber: payload.mobileNumber,
            passwordHash,
            role: "CENTER",
          },
        });

        return tx.center.create({
          data: {
            id,
            userId: id,
            displayCode,
            centerName: payload.centerName,
            doctorName: payload.doctorName,
            counsellorName: payload.counsellorName,
            contactPerson: payload.contactPerson,
            mobileNumber: payload.mobileNumber,
            email: payload.email,
            address: payload.address,
            city: payload.city,
            state: payload.state,
            ...(businessRule && {
              businessRule: {
                create: {
                  ...businessRule,
                  agreedPriceIncludesPolicy:
                    businessRule.agreedPriceIncludesPolicy ?? false,
                },
              },
            }),
          },
          include: CENTER_INCLUDE,
        });
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw centerErrors.contactAlreadyExists();
      }
      throw error;
    }

    await logger.logSuccess({
      module: "CENTER",
      event: CENTER_EVENTS.CREATE_CENTER,
      message: "Center Created Successfully",
      requestId,
      metadata: { centerId: center.id, displayCode: center.displayCode },
    });

    notifyCenterCreated(center, requestId);

    return center;
  }

  /**
   * Every center, A → Z by name.
   * `forAdmin` = full records with pricing rules; otherwise the trimmed
   * directory entries (see `CenterDirectoryEntry`).
   */
  async getAllCenters(forAdmin: true): Promise<CenterWithBusinessRule[]>;
  async getAllCenters(forAdmin: false): Promise<CenterDirectoryEntry[]>;
  async getAllCenters(
    forAdmin: boolean,
  ): Promise<CenterWithBusinessRule[] | CenterDirectoryEntry[]> {
    const centers = await prisma.center.findMany({
      include: CENTER_INCLUDE,
      orderBy: { centerName: "asc" },
    });

    return forAdmin ? centers : centers.map(toCenterDirectoryEntry);
  }

  async getCenterById(id: string): Promise<CenterWithBusinessRule | null> {
    return prisma.center.findUnique({
      where: { id },
      include: CENTER_INCLUDE,
    });
  }

  async updateCenter(
    id: string,
    payload: UpdateCenterInput,
    requestId?: string,
  ): Promise<CenterWithBusinessRule> {
    // The password and business rule are not columns of the Center itself.
    const { businessRule, password, ...centerData } = payload;
    const passwordHash = password ? await hashPassword(password) : undefined;

    let center;
    try {
      center = await prisma.$transaction(async (tx) => {
        const updated = await tx.center.update({
          where: { id },
          data: {
            ...centerData,
            ...(businessRule && {
              businessRule: {
                upsert: { update: businessRule, create: businessRule },
              },
            }),
          },
          include: CENTER_INCLUDE,
        });

        // Keep the login account in step (name, email, phone, password, and
        // whether the center may log in).
        await tx.user.updateMany({
          where: { id },
          data: toUserAccountUpdate(centerData, passwordHash),
        });

        return updated;
      });
    } catch (error) {
      throw this.translateWriteError(error);
    }

    await logger.logAudit({
      module: "CENTER",
      event: CENTER_EVENTS.UPDATE_CENTER,
      message: "Center Updated",
      requestId,
      metadata: { centerId: center.id },
    });

    return center;
  }

  /** Approves a center: it becomes ACTIVE and can log in. */
  async approveCenter(
    id: string,
    requestId?: string,
  ): Promise<CenterWithBusinessRule> {
    const center = await this.setStatus(id, "ACTIVE");

    await logger.logAudit({
      module: "CENTER",
      event: CENTER_EVENTS.APPROVE_CENTER,
      message: "Center Approved",
      requestId,
      metadata: { centerId: center.id },
    });

    return center;
  }

  /** Rejects a center: it is SUSPENDED and its login is blocked. */
  async rejectCenter(
    id: string,
    requestId?: string,
  ): Promise<CenterWithBusinessRule> {
    const center = await this.setStatus(id, "SUSPENDED");

    await logger.logAudit({
      module: "CENTER",
      event: CENTER_EVENTS.REJECT_CENTER,
      message: "Center Rejected",
      requestId,
      metadata: { centerId: center.id },
    });

    return center;
  }

  /**
   * Deletes the center and its login account. A center that already has
   * donor requests / documents can't be deleted (they must keep pointing at
   * it) — set it to INACTIVE instead.
   */
  async deleteCenter(id: string, requestId?: string): Promise<void> {
    let center;
    try {
      center = await prisma.$transaction(async (tx) => {
        const deleted = await tx.center.delete({ where: { id } });
        // Removes the mirrored User too (cascades to its RefreshTokens).
        await tx.user.deleteMany({ where: { id } });
        return deleted;
      });
    } catch (error) {
      if (isForeignKeyConstraintError(error)) throw centerErrors.centerInUse();
      throw this.translateWriteError(error);
    }

    await logger.logAudit({
      module: "CENTER",
      event: CENTER_EVENTS.DELETE_CENTER,
      message: "Center Deleted",
      requestId,
      metadata: { centerId: center.id },
    });
  }

  // ───────────────────────────── private helpers ─────────────────────────────

  /** Changes the status and the login flag of the mirrored User together. */
  private async setStatus(
    id: string,
    status: CenterStatus,
  ): Promise<CenterWithBusinessRule> {
    try {
      return await prisma.$transaction(async (tx) => {
        const updated = await tx.center.update({
          where: { id },
          data: { status },
          include: CENTER_INCLUDE,
        });
        await tx.user.updateMany({
          where: { id },
          data: { isActive: canLogIn(status) },
        });
        return updated;
      });
    } catch (error) {
      throw this.translateWriteError(error);
    }
  }

  /** Prisma "missing row" / "duplicate" errors -> the right HTTP error. */
  private translateWriteError(error: unknown): unknown {
    if (isRecordNotFoundError(error)) return centerErrors.centerNotFound();
    if (isUniqueConstraintError(error)) return centerErrors.contactAlreadyExists();
    return error;
  }
}

export const centerService = new CenterService();