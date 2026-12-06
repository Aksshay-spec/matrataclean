//server/modules/center/services/center.service.ts
import { randomUUID } from "crypto";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { notificationService } from "../../../shared/notification/notification.service";
import { CENTER_EVENTS } from "../../../shared/logger/events/center.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import type {
  CreateCenterInput,
  UpdateCenterInput,
} from "../types/center.types";
import bcrypt from "bcrypt";

class CenterService {
  async createCenter(payload: CreateCenterInput, requestId?: string) {
    const id = randomUUID();
    const displayCode = generateDisplayCode(id, "CENTER");

    if (!payload.password) {
      throw new Error("PASSWORD_REQUIRED");
    }
    const passwordHash = await bcrypt.hash(payload.password, 10);

    // Create Center + a mirrored User row (same id) in a single transaction
    // so the center can log in through the normal /auth/login flow.
   const [center] = await prisma.$transaction(async (tx) => {
  // Create User first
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

  // Now create Center and connect User
  const createdCenter = await tx.center.create({
    data: {
      id,

      user: {
        connect: {
          id,
        },
      },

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

      ...(payload.businessRule && {
        businessRule: {
          create: {
            creditLimit: payload.businessRule.creditLimit,
            tcs: payload.businessRule.tcs,
            costPerDonor: payload.businessRule.costPerDonor,
            costPerDonorDocument: payload.businessRule.costPerDonorDocument,
            agreedPriceIncludesPolicy:
              payload.businessRule.agreedPriceIncludesPolicy ?? false,
          },
        },
      }),
    },
    include: {
      businessRule: true,
    },
  });

  return [createdCenter];
});

    await logger.logSuccess({
      module: "CENTER",
      event: CENTER_EVENTS.CREATE_CENTER,
      message: "Center Created Successfully",
      requestId,
      metadata: {
        centerId: center.id,
        displayCode: center.displayCode,
      },
    });

    void notificationService.notifyAdmin({
      module: "CENTER",
      event: CENTER_EVENTS.CREATE_CENTER,
      title: "New Center Added",
      message: `A new center "${center.centerName}" (${center.displayCode}) has been added.`,
      requestId,
      centerId: center.id,
      metadata: {
        centerId: center.id,
        displayCode: center.displayCode,
        centerName: center.centerName,
        email: center.email,
        mobileNumber: center.mobileNumber,
        city: center.city,
      },
    });

    void notificationService.notifyCenter({
      module: "CENTER",
      event: CENTER_EVENTS.CREATE_CENTER,
      title: "Welcome to Matrata",
      message: `Your center "${center.centerName}" (${center.displayCode}) has been registered successfully.`,
      requestId,
      centerId: center.id,
      metadata: {
        displayCode: center.displayCode,
        centerName: center.centerName,
        status: center.status,
      },
    });

    return center;
  }

  // CHANGED — was `orderBy: { createdAt: "desc" }` (newest first). The
  // client wants the Admin /centers page sorted alphabetically by
  // center name (A → Z) instead.
  async getAllCenters() {
    return prisma.center.findMany({
      include: { businessRule: true },
      orderBy: { centerName: "asc" },
    });
  }

  async getCenterById(id: string) {
    return prisma.center.findUnique({
      where: { id },
      include: {
        requests: true,
        businessRule: true,
      },
    });
  }

  async updateCenter(
    id: string,
    payload: UpdateCenterInput,
    requestId?: string,
  ) {
    const { businessRule, password, ...centerData } = payload;

    const updateData: any = {
      ...centerData,
    };

    let passwordHash: string | undefined;
    if (password) {
      passwordHash = await bcrypt.hash(password, 10);
      updateData.passwordHash = passwordHash;
    }

    const center = await prisma.$transaction(async (tx) => {
      const updatedCenter = await tx.center.update({
        where: { id },
        data: {
          ...updateData,
          ...(businessRule && {
            businessRule: {
              upsert: {
                update: businessRule,
                create: businessRule,
              },
            },
          }),
        },
        include: {
          businessRule: true,
        },
      });

      // Keep the mirrored User row in sync (name, email, phone, password).
      await tx.user.updateMany({
        where: { id },
        data: {
          ...(centerData.centerName !== undefined && {
            name: centerData.centerName,
          }),
          ...(centerData.email !== undefined && { email: centerData.email }),
          ...(centerData.mobileNumber !== undefined && {
            phoneNumber: centerData.mobileNumber,
          }),
          ...(passwordHash !== undefined && { passwordHash }),
          // NEW: if status changed via this endpoint, keep login access in sync.
          // Only ACTIVE centers can log in; everything else is blocked.
          ...(centerData.status !== undefined && {
            isActive: centerData.status === "ACTIVE",
          }),
        },
      });

      return updatedCenter;
    });

    await logger.logAudit({
      module: "CENTER",
      event: CENTER_EVENTS.UPDATE_CENTER,
      message: "Center Updated",
      requestId,
      metadata: {
        centerId: center.id,
      },
    });

    return center;
  }

  async approveCenter(id: string, requestId?: string) {
    const center = await prisma.$transaction(async (tx) => {
      const updatedCenter = await tx.center.update({
        where: { id },
        data: { status: "ACTIVE" },
        include: { businessRule: true },
      });

      // Reactivate the mirrored User account too, in case it was
      // deactivated when the center was rejected/suspended.
      await tx.user.updateMany({
        where: { id },
        data: { isActive: true },
      });

      return updatedCenter;
    });

    await logger.logAudit({
      module: "CENTER",
      event: CENTER_EVENTS.APPROVE_CENTER,
      message: "Center Approved",
      requestId,
      metadata: { centerId: center.id },
    });

    return center;
  }

  async rejectCenter(id: string, requestId?: string) {
    const center = await prisma.$transaction(async (tx) => {
      const updatedCenter = await tx.center.update({
        where: { id },
        data: { status: "SUSPENDED" },
        include: { businessRule: true },
      });

      // Block login on the mirrored User account while suspended.
      await tx.user.updateMany({
        where: { id },
        data: { isActive: false },
      });

      return updatedCenter;
    });

    await logger.logAudit({
      module: "CENTER",
      event: CENTER_EVENTS.REJECT_CENTER,
      message: "Center Rejected",
      requestId,
      metadata: { centerId: center.id },
    });

    return center;
  }

  async deleteCenter(id: string, requestId?: string) {
    const center = await prisma.$transaction(async (tx) => {
      const deletedCenter = await tx.center.delete({
        where: { id },
      });

      // Clean up the mirrored User row too (cascades to RefreshToken).
      await tx.user.deleteMany({ where: { id } });

      return deletedCenter;
    });

    await logger.logAudit({
      module: "CENTER",
      event: CENTER_EVENTS.DELETE_CENTER,
      message: "Center Deleted",
      requestId,
      metadata: { centerId: center.id },
    });

    return center;
  }
}

export const centerService = new CenterService();