// server/modules/donor/services/donor.service.ts
import { randomUUID } from "crypto";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { notificationService } from "../../../shared/notification/notification.service";
import { DONOR_EVENTS } from "../../../shared/logger/events/donor.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import { imagekitService } from "../../../shared/imagekit/imagekit.service";
import type { UploadedFile } from "../../../shared/imagekit/imagekit.service";
import type {
  CreateDonorInput,
  UpdateDonorInput,
  HealthReportDocumentKey,
  DonorAttribution,
  DonorStatusValue,
} from "../types/donor.types";
import { HEALTH_REPORT_DOCUMENT_KEYS } from "../types/donor.types";

function parseHealthReports(raw?: string | null): Record<string, string> {
  const map: Record<string, string> = {};
  if (!raw) return map;
  const pattern = /(\w+)="([^"]*)"/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(raw)) !== null) {
    const [, key, value] = match;
    if (value) map[key] = value;
  }
  return map;
}

function serializeHealthReports(map: Record<string, string>): string {
  return HEALTH_REPORT_DOCUMENT_KEYS.filter((key) => map[key])
    .map((key) => `${key}="${map[key]}"`)
    .join(",");
}

// NEW — keeps `numberOfChildren` (the legacy total, still read by the donor
// lists and generated PDFs) in sync with the boys/girls split. Only applied
// when BOTH counts are supplied, so a partial update never guesses.
function withChildTotal<
  T extends {
    numberOfBoys?: number;
    numberOfGirls?: number;
    numberOfChildren?: string;
  },
>(data: T): T {
  const { numberOfBoys, numberOfGirls } = data;
  if (numberOfBoys === undefined || numberOfGirls === undefined) return data;
  return { ...data, numberOfChildren: String(numberOfBoys + numberOfGirls) };
}

// Shared `include` for anywhere we want to show "who created this donor".
// Kept minimal (id/name/role) — never leak passwordHash etc.
const CREATOR_INCLUDE = {
  creator: {
    select: { id: true, name: true, role: true, displayCode: true },
  },
  // NEW — the Bank this donor belongs to (null = Matrata's own donor), so the
  // admin donor list can show "Super Admin (Bank Name)" under Created By.
  bank: {
    select: { id: true, name: true, displayCode: true },
  },
} as const;

class DonorService {
  /**
   * Create Donor
   * @param attribution - who's creating this donor and, if applicable,
   *   which center it should be attributed to. Role-agnostic by design:
   *   CENTER, SUB_AGENT, AGENT, and ADMIN all pass through here the same
   *   way — only `centerId` is ever role-conditional (resolved upstream
   *   in the controller, only for CENTER users).
   */
async createDonor(
    rawPayload: CreateDonorInput,
    requestId?: string,
    attribution?: DonorAttribution,
  ) {
    const payload = withChildTotal(rawPayload);
    try {
      const id = randomUUID();
      const displayCode = generateDisplayCode(id, "DONOR");

      const donor = await prisma.donor.create({
        data: {
          id,
          displayCode,
          fullName: payload.fullName,
          aadhaarNumber: payload.aadhaarNumber,
          spouseName: payload.spouseName,
          dateOfBirth: payload.dateOfBirth,
          maritalStatus: payload.maritalStatus,
          religion: payload.religion,
          qualification: payload.qualification,
          occupation: payload.occupation,
          monthlyIncome: payload.monthlyIncome,
          mobileNumber: payload.mobileNumber,
          email: payload.email,
          address: payload.address,
          city: payload.city,
          state: payload.state,

          height: payload.height,
          weight: payload.weight,
          bodyBuilt: payload.bodyBuilt,
          hairColour: payload.hairColour,
          eyeColour: payload.eyeColour,
          skinTone: payload.skinTone,
          numberOfChildren: payload.numberOfChildren,
          numberOfBoys: payload.numberOfBoys,
          numberOfGirls: payload.numberOfGirls,

          doctorName: payload.doctorName,
          counsellorName: payload.counsellorName,
          clinicName: payload.clinicName,
          clinicAddress: payload.clinicAddress,
          clinicRegistrationNo: payload.clinicRegistrationNo,
          consultationDate: payload.consultationDate,
          recruitmentDate: payload.recruitmentDate,
          supplyDate: payload.supplyDate,
          formFiledBy: payload.formFiledBy,

          placeOfBirth: payload.placeOfBirth,
          spouseEducation: payload.spouseEducation,
          spouseOccupation: payload.spouseOccupation,
          isSpouseNominee: payload.isSpouseNominee ?? false,
          nomineeName: payload.nomineeName,
          nomineeRelation: payload.nomineeRelation,
          nomineeDob: payload.nomineeDob,
          nomineeGender: payload.nomineeGender,
          nomineePinCode: payload.nomineePinCode,

          numberOfDeliveries: payload.numberOfDeliveries,
          numberOfAbortions: payload.numberOfAbortions,
          menstrualHistory: payload.menstrualHistory,
          contraceptiveHistory: payload.contraceptiveHistory,

          recruiterName: payload.recruiterName,
          artClinicRegistrationNo: payload.artClinicRegistrationNo,
          receiptNumber: payload.receiptNumber,

          centerId: attribution?.centerId ?? undefined,
          createdById: attribution?.createdById ?? undefined,
          createdByRole: attribution?.createdByRole ?? undefined,
          // NEW — bank the donor belongs to (admin's applied bank)
          bankId: attribution?.bankId ?? undefined,

          // NEW — links this donor back to the request it was added for,
          // so "how many donors has this sub-agent added for request X"
          // can be computed later without any extra join table.
          sourceRequestId: payload.requestId ?? undefined,

          medicalDetails: payload.medicalDetails
            ? { create: { ...payload.medicalDetails } }
            : undefined,
          documentDetails: payload.documentDetails
            ? { create: { ...payload.documentDetails } }
            : undefined,
        },
        include: {
          medicalDetails: true,
          documentDetails: true,
          ...CREATOR_INCLUDE,
        },
      });

      await logger.logSuccess({
        module: "DONOR",
        event: DONOR_EVENTS.CREATE_DONOR,
        message: "Donor Created Successfully",
        requestId,
        metadata: {
          donorId: donor.id,
          displayCode: donor.displayCode,
          centerId: attribution?.centerId ?? null,
          createdById: attribution?.createdById ?? null,
          createdByRole: attribution?.createdByRole ?? null,
          bankId: attribution?.bankId ?? null,
          sourceRequestId: payload.requestId ?? null,
        },
      });

      void notificationService.notifyAdmin({
        module: "DONOR",
        event: DONOR_EVENTS.CREATE_DONOR,
        title: "New Donor Added",
        message: `A new donor "${donor.fullName}" (${donor.displayCode}) has been added.`,
        requestId,
        centerId: attribution?.centerId ?? null,
        metadata: {
          donorId: donor.id,
          displayCode: donor.displayCode,
          fullName: donor.fullName,
          centerId: attribution?.centerId ?? null,
          createdByRole: attribution?.createdByRole ?? null,
        },
      });

      void notificationService.notifyCenter({
        module: "DONOR",
        event: DONOR_EVENTS.CREATE_DONOR,
        title: "New Donor Added",
        message: `A new donor "${donor.fullName}" (${donor.displayCode}) has been added to your center.`,
        requestId,
        centerId: attribution?.centerId ?? null,
        metadata: {
          donorId: donor.id,
          displayCode: donor.displayCode,
          fullName: donor.fullName,
        },
      });

      return donor;
    } catch (error: any) {
      if (error.code === "P2002") {
        await logger.logFailed({
          module: "DONOR",
          event: DONOR_EVENTS.DUPLICATE_AADHAAR,
          message: "Duplicate Aadhaar Number",
          requestId,
          metadata: { aadhaarNumber: payload.aadhaarNumber },
        });
        throw new Error("AADHAAR_ALREADY_EXISTS");
      }
      throw error;
    }
  }

  async checkAadhaarExists(aadhaarNumber: string): Promise<boolean> {
    const donor = await prisma.donor.findUnique({
      where: { aadhaarNumber },
      select: { id: true },
    });
    return !!donor;
  }

  /**
   * Get All Donors — ADMIN ONLY. Includes creator info so the admin UI
   * can show "Created By: Sub-Agent — Ramesh Kumar" etc.
   */
  async getAllDonors(bankId?: string) {
    // bankId: undefined -> every donor; "MATRATA" -> Matrata's own donors
    // (bankId IS NULL); anything else -> that bank's donors.
    const where =
      bankId === undefined
        ? {}
        : bankId === "MATRATA"
          ? { bankId: null }
          : { bankId };

    return prisma.donor.findMany({
      where,
      include: {
        medicalDetails: true,
        documentDetails: true,
        ...CREATOR_INCLUDE,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * Get donors added by a specific center — used for the CENTER role.
   * Unchanged: this is "all donors under this center", regardless of
   * which individual user at that center added them.
   */
  async getDonorsByCenter(centerId: string) {
    return prisma.donor.findMany({
      where: { centerId },
      include: {
        medicalDetails: true,
        documentDetails: true,
        ...CREATOR_INCLUDE,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * NEW — donors personally created by a given user. This is what
   * SUB_AGENT (and, later, AGENT) uses to see only "their own" donors,
   * as opposed to CENTER's "everyone at my center" view above. Same
   * query works for any role since it's keyed purely on createdById.
   */
  async getDonorsByCreatorId(userId: string) {
    return prisma.donor.findMany({
      where: { createdById: userId },
      include: {
        medicalDetails: true,
        documentDetails: true,
        ...CREATOR_INCLUDE,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async getDonorById(id: string) {
    return prisma.donor.findUnique({
      where: { id },
      include: {
        medicalDetails: true,
        documentDetails: true,
        ...CREATOR_INCLUDE,
      },
    });
  }

  async updateDonor(
    id: string,
    payload: UpdateDonorInput,
    requestId?: string,
  ) {
    const { medicalDetails, documentDetails, ...rawDonorData } = payload;
    const donorData = withChildTotal(rawDonorData);

    const donor = await prisma.donor.update({
      where: { id },
      data: {
        ...donorData,

        ...(medicalDetails && {
          medicalDetails: {
            upsert: {
              update: medicalDetails,
              create: medicalDetails,
            },
          },
        }),

        ...(documentDetails && {
          documentDetails: {
            upsert: {
              update: documentDetails,
              create: documentDetails,
            },
          },
        }),
      },
    });

    await logger.logAudit({
      module: "DONOR",
      event: DONOR_EVENTS.UPDATE_DONOR,
      message: "Donor Updated",
      requestId,
      metadata: { donorId: donor.id },
    });

    void notificationService.notifyAdmin({
      module: "DONOR",
      event: DONOR_EVENTS.UPDATE_DONOR,
      title: "Donor Updated",
      message: `Donor "${donor.fullName}" (${donor.displayCode}) was updated.`,
      requestId,
      centerId: donor.centerId ?? null,
      metadata: { donorId: donor.id, displayCode: donor.displayCode },
    });

    void notificationService.notifyCenter({
      module: "DONOR",
      event: DONOR_EVENTS.UPDATE_DONOR,
      title: "Donor Updated",
      message: `Your donor "${donor.fullName}" (${donor.displayCode}) was updated.`,
      requestId,
      centerId: donor.centerId ?? null,
      metadata: { donorId: donor.id, displayCode: donor.displayCode },
    });

    return donor;
  }

  /**
   * NEW — ADMIN status change. Writes a DonorStatusHistory row alongside
   * the update so the transition is auditable (old → new, who, remarks).
   */
  async updateDonorStatus(
    id: string,
    status: DonorStatusValue,
    requestId?: string,
    changedById?: string,
    remarks?: string,
  ) {
    const existing = await prisma.donor.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!existing) throw new Error("DONOR_NOT_FOUND");

    const [donor] = await prisma.$transaction([
      prisma.donor.update({
        where: { id },
        data: { status },
        include: { medicalDetails: true, documentDetails: true, ...CREATOR_INCLUDE },
      }),
      prisma.donorStatusHistory.create({
        data: {
          donorId: id,
          oldStatus: existing.status,
          newStatus: status,
          remarks,
          changedById,
        },
      }),
    ]);

    await logger.logAudit({
      module: "DONOR",
      event: DONOR_EVENTS.UPDATE_DONOR,
      message: "Donor Status Updated",
      requestId,
      metadata: { donorId: id, oldStatus: existing.status, newStatus: status },
    });

    void notificationService.notifyAdmin({
      module: "DONOR",
      event: DONOR_EVENTS.UPDATE_DONOR,
      title: "Donor Status Updated",
      message: `Donor (${id}) status changed from ${existing.status} to ${status}.`,
      requestId,
      centerId: donor.centerId ?? null,
      metadata: { donorId: id, oldStatus: existing.status, newStatus: status, remarks },
    });

    void notificationService.notifyCenter({
      module: "DONOR",
      event: DONOR_EVENTS.UPDATE_DONOR,
      title: "Donor Status Updated",
      message: `Your donor's status changed from ${existing.status} to ${status}.`,
      requestId,
      centerId: donor.centerId ?? null,
      metadata: { donorId: id, oldStatus: existing.status, newStatus: status, remarks },
    });

    return donor;
  }

  async uploadDonorPhoto(
    donorId: string,
    file: UploadedFile,
    requestId?: string,
  ) {
    try {
      const result = await imagekitService.uploadFile(
        file,
        `/donors/${donorId}/photo`,
        requestId,
      );

      const donor = await prisma.donor
        .update({
          where: { id: donorId },
          data: { photoUrl: result.url },
        })
        .catch((error: any) => {
          if (error.code === "P2025") {
            throw new Error("DONOR_NOT_FOUND");
          }
          throw error;
        });

      await logger.logSuccess({
        module: "DONOR",
        event: DONOR_EVENTS.UPDATE_DONOR_PHOTO,
        message: "Donor photo uploaded and saved successfully",
        requestId,
        metadata: { donorId, url: result.url, fileId: result.fileId },
      });

      return { donorId, photoUrl: donor.photoUrl };
    } catch (error: any) {
      await logger.logFailed({
        module: "DONOR",
        event: DONOR_EVENTS.UPDATE_DONOR_PHOTO_FAILED,
        message: `Failed to upload donor photo: ${error.message}`,
        requestId,
        metadata: { donorId, error: error.message },
      });
      throw error;
    }
  }

  async uploadHealthReports(
    donorId: string,
    documents: Partial<Record<HealthReportDocumentKey, UploadedFile>>,
    requestId?: string,
  ) {
    const slotKeys = Object.keys(documents) as HealthReportDocumentKey[];

    try {
      const uploadResults = await Promise.all(
        slotKeys.map(async (key) => {
          const file = documents[key] as UploadedFile;
          const result = await imagekitService.uploadFile(
            file,
            `/donors/${donorId}/health-reports/${key}`,
            requestId,
          );
          return { key, url: result.url, fileId: result.fileId };
        }),
      );

      const existing = await prisma.donorDocument.findUnique({
        where: { donorId },
      });

      const map = parseHealthReports(existing?.healthReports);

      for (const { key, url } of uploadResults) {
        map[key] = url;
      }

      const combined = serializeHealthReports(map);

      const document = await prisma.donorDocument.upsert({
        where: { donorId },
        update: { healthReports: combined },
        create: { donorId, healthReports: combined },
      });

      await logger.logSuccess({
        module: "DONOR",
        event: DONOR_EVENTS.UPDATE_HEALTH_REPORTS,
        message: "Health report document(s) uploaded and saved successfully",
        requestId,
        metadata: {
          donorId,
          uploadedSlots: uploadResults.map((r) => r.key),
          urls: uploadResults.map((r) => r.url),
        },
      });

      return { donorId, healthReports: map, document };
    } catch (error: any) {
      await logger.logFailed({
        module: "DONOR",
        event: DONOR_EVENTS.UPDATE_HEALTH_REPORTS_FAILED,
        message: `Failed to upload health report document(s): ${error.message}`,
        requestId,
        metadata: { donorId, slots: slotKeys, error: error.message },
      });
      throw error;
    }
  }

  /**
   * NEW — AGENT: donors that a SUB_AGENT registered (minimal profile)
   * and that no AGENT has claimed yet. Optionally filtered by the
   * sub-agent's own state/city (User.state / User.city — that's where
   * a sub-agent's location lives, see subAgent.service.ts).
   */
  async getSubAgentDonorsAvailableToClaim(filters?: {
    state?: string;
    city?: string;
  }) {
    return prisma.donor.findMany({
      where: {
        createdByRole: "SUB_AGENT",
        claimedByAgentId: null,
        creator: {
          is: {
            ...(filters?.state ? { state: filters.state } : {}),
            ...(filters?.city ? { city: filters.city } : {}),
          },
        },
      },
      include: { ...CREATOR_INCLUDE },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * NEW — AGENT: "my donors" = donors this agent directly created
   * themselves (createdByRole = AGENT) UNION donors originally added by
   * a sub-agent that this agent has since claimed/completed.
   */
  async getDonorsForAgent(agentId: string) {
    return prisma.donor.findMany({
      where: {
        OR: [
          { createdById: agentId, createdByRole: "AGENT" },
          { claimedByAgentId: agentId },
        ],
      },
      include: {
        medicalDetails: true,
        documentDetails: true,
        ...CREATOR_INCLUDE,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * NEW — AGENT: claims a sub-agent-originated donor and fills in the
   * rest of the profile in one shot. This is an UPDATE, not a create —
   * the donor already exists (aadhaar is unique), we're just completing
   * it and stamping `claimedByAgentId`/`claimedAt`. Once claimed, the
   * donor drops out of getSubAgentDonorsAvailableToClaim() and shows up
   * in getDonorsForAgent() for this agent.
   */
  async claimDonorByAgent(
    id: string,
    payload: UpdateDonorInput,
    agentId: string,
    requestId?: string,
  ) {
    const existing = await prisma.donor.findUnique({
      where: { id },
      select: { id: true, createdByRole: true, claimedByAgentId: true },
    });
    if (!existing) throw new Error("DONOR_NOT_FOUND");
    if (existing.claimedByAgentId) throw new Error("DONOR_ALREADY_CLAIMED");

    const { medicalDetails, documentDetails, ...rawDonorData } = payload;
    const donorData = withChildTotal(rawDonorData);

    try {
      const donor = await prisma.donor.update({
        where: { id },
        data: {
          ...donorData,
          claimedByAgentId: agentId,
          claimedAt: new Date(),

          ...(medicalDetails && {
            medicalDetails: {
              upsert: { update: medicalDetails, create: medicalDetails },
            },
          }),

          ...(documentDetails && {
            documentDetails: {
              upsert: { update: documentDetails, create: documentDetails },
            },
          }),
        },
        include: {
          medicalDetails: true,
          documentDetails: true,
          ...CREATOR_INCLUDE,
        },
      });

      await logger.logAudit({
        module: "DONOR",
        event: DONOR_EVENTS.UPDATE_DONOR,
        message: "Donor Claimed By Agent",
        requestId,
        metadata: { donorId: donor.id, agentId },
      });

      void notificationService.notifyAdmin({
        module: "DONOR",
        event: DONOR_EVENTS.UPDATE_DONOR,
        title: "Donor Claimed By Agent",
        message: `Donor "${donor.fullName}" (${donor.displayCode}) was claimed by an agent.`,
        requestId,
        centerId: donor.centerId ?? null,
        metadata: { donorId: donor.id, displayCode: donor.displayCode, agentId },
      });

      return donor;
    } catch (error: any) {
      if (error.code === "P2002") throw new Error("AADHAAR_ALREADY_EXISTS");
      throw error;
    }
  }
}

export const donorService = new DonorService();