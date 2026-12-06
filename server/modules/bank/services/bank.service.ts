// server/modules/bank/services/bank.service.ts
import { randomUUID } from "crypto";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { BANK_EVENTS } from "../../../shared/logger/events/bank.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import { imagekitService } from "../../../shared/imagekit/imagekit.service";
import type { UploadedFile } from "../../../shared/imagekit/imagekit.service";
import type { CreateBankInput, UpdateBankInput } from "../types/bank.types";

// Optional images uploaded with the bank form.
export interface BankFiles {
  signature?: UploadedFile;
  stamp?: UploadedFile;
}

// Never expose passwordHash (always null for banks, but strip anyway) or the
// internal ImageKit file ids.
function toSummary(user: any) {
  const { passwordHash, signatureFileId, stampFileId, ...rest } = user;
  return rest;
}

// Uploads the signature / stamp (whichever were sent) and returns the columns
// to store on the bank row.
async function uploadBankFiles(
  bankId: string,
  files: BankFiles | undefined,
  requestId?: string,
) {
  const data: {
    signatureUrl?: string;
    signatureFileId?: string;
    stampUrl?: string;
    stampFileId?: string;
  } = {};

  if (files?.signature) {
    const r = await imagekitService.uploadFile(
      files.signature,
      `/banks/${bankId}/signature`,
      requestId,
    );
    data.signatureUrl = r.url;
    data.signatureFileId = r.fileId;
  }
  if (files?.stamp) {
    const r = await imagekitService.uploadFile(
      files.stamp,
      `/banks/${bankId}/stamp`,
      requestId,
    );
    data.stampUrl = r.url;
    data.stampFileId = r.fileId;
  }
  return data;
}

export const MATRATA_BANK_ID = "MATRATA";

class BankService {
  /**
   * ADMIN — add a Sub-Admin / Bank.
   * Same User table & same fields as other admin-created accounts, but:
   *  - role is BANK
   *  - no password is stored (passwordHash = null) -> can never log in
   *  - mustResetPassword = false (there is no password to reset)
   */
  async createBank(
    payload: CreateBankInput,
    requestId?: string,
    createdById?: string,
    files?: BankFiles,
  ) {
    const id = randomUUID();
    const displayCode = generateDisplayCode(id, "BANK");

    try {
      const bank = await prisma.user.create({
        data: {
          id,
          displayCode,
          name: payload.name,
          email: payload.email,
          phoneNumber: payload.phoneNumber,
          address: payload.address,
          state: payload.state,
          city: payload.city,
          passwordHash: null,
          role: "BANK",
          isActive: true,
          mustResetPassword: false,
          createdById: createdById ?? null,
        },
      });

      // Upload signature / stamp (if any). If the upload fails, remove the
      // just-created bank so we never leave a half-created record behind.
      let finalBank = bank;
      if (files?.signature || files?.stamp) {
        try {
          const fileData = await uploadBankFiles(bank.id, files, requestId);
          finalBank = await prisma.user.update({
            where: { id: bank.id },
            data: fileData,
          });
        } catch (uploadError) {
          await prisma.user.delete({ where: { id: bank.id } }).catch(() => {});
          throw uploadError;
        }
      }

      await logger.logSuccess({
        module: "BANK",
        event: BANK_EVENTS.CREATE_BANK,
        message: "Bank Created Successfully",
        requestId,
        metadata: {
          bankId: bank.id,
          displayCode: bank.displayCode,
          createdById: createdById ?? null,
        },
      });

      return toSummary(finalBank);
    } catch (error: any) {
      if (error.code === "P2002") {
        await logger.logFailed({
          module: "BANK",
          event: BANK_EVENTS.DUPLICATE_CONTACT,
          message: "Duplicate email or phone number",
          requestId,
          metadata: { email: payload.email, phoneNumber: payload.phoneNumber },
        });
        throw new Error("CONTACT_ALREADY_EXISTS");
      }
      throw error;
    }
  }

  async checkContactExists(
    email?: string,
    phoneNumber?: string,
    excludeId?: string,
  ): Promise<boolean> {
    if (!email && !phoneNumber) return false;

    const or: any[] = [];
    if (email) or.push({ email });
    if (phoneNumber) or.push({ phoneNumber });

    const user = await prisma.user.findFirst({
      where: {
        OR: or,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });
    return !!user;
  }

  async getAllBanks() {
    const banks = await prisma.user.findMany({
      where: { role: "BANK" },
      orderBy: { createdAt: "desc" },
    });
    return banks.map(toSummary);
  }

  async getBankById(id: string) {
    const bank = await prisma.user.findFirst({
      where: { id, role: "BANK" },
    });
    return bank ? toSummary(bank) : null;
  }

  async updateBank(
    id: string,
    payload: UpdateBankInput,
    requestId?: string,
    files?: BankFiles,
  ) {
    const existing = await prisma.user.findFirst({
      where: { id, role: "BANK" },
    });
    if (!existing) throw new Error("BANK_NOT_FOUND");

    try {
      // Upload new images first; remove the replaced ones from ImageKit after
      // the row has been updated successfully.
      const fileData = await uploadBankFiles(id, files, requestId);

      const bank = await prisma.user.update({
        where: { id },
        data: { ...payload, ...fileData },
      });

      if (fileData.signatureFileId && existing.signatureFileId) {
        await imagekitService.deleteFile(existing.signatureFileId, requestId);
      }
      if (fileData.stampFileId && existing.stampFileId) {
        await imagekitService.deleteFile(existing.stampFileId, requestId);
      }

      await logger.logAudit({
        module: "BANK",
        event: BANK_EVENTS.UPDATE_BANK,
        message: "Bank Updated",
        requestId,
        metadata: { bankId: bank.id },
      });

      return toSummary(bank);
    } catch (error: any) {
      if (error.code === "P2002") {
        throw new Error("CONTACT_ALREADY_EXISTS");
      }
      throw error;
    }
  }


  // ── Dashboard data per bank ───────────────────────────────────────────
  // bankId === "MATRATA" -> Matrata's own donors (bankId IS NULL).
  // Otherwise -> donors belonging to that Bank.
  async getDashboardStats(bankId: string) {
    const isMatrata = bankId === MATRATA_BANK_ID;

    if (!isMatrata) {
      const bank = await prisma.user.findFirst({
        where: { id: bankId, role: "BANK" },
        select: { id: true },
      });
      if (!bank) throw new Error("BANK_NOT_FOUND");
    }

    const base = isMatrata ? { bankId: null } : { bankId };

    const [total, pending, approved, assigned] = await Promise.all([
      prisma.donor.count({ where: base }),
      prisma.donor.count({ where: { ...base, status: "PENDING" } }),
      prisma.donor.count({ where: { ...base, status: "APPROVED" } }),
      prisma.donor.count({ where: { ...base, status: "ASSIGNED" } }),
    ]);

    return { total, pending, approved, assigned };
  }

  // ── Donor <-> Bank assignment ─────────────────────────────────────────
  async listDonorAssignments() {
    return prisma.donor.findMany({
      select: {
        id: true,
        displayCode: true,
        fullName: true,
        status: true,
        mobileNumber: true,
        city: true,
        state: true,
        bankId: true,
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async assignDonors(
    bankId: string | null,
    donorIds: string[],
    requestId?: string,
  ) {
    const targetBankId = bankId === MATRATA_BANK_ID ? null : bankId;

    if (targetBankId) {
      const bank = await prisma.user.findFirst({
        where: { id: targetBankId, role: "BANK" },
        select: { id: true },
      });
      if (!bank) throw new Error("BANK_NOT_FOUND");
    }

    const result = await prisma.donor.updateMany({
      where: { id: { in: donorIds } },
      data: { bankId: targetBankId },
    });

    await logger.logAudit({
      module: "BANK",
      event: BANK_EVENTS.ASSIGN_DONORS,
      message: "Donors Assigned To Bank",
      requestId,
      metadata: { bankId: targetBankId, count: result.count },
    });

    return { updated: result.count };
  }

  async deleteBank(id: string, requestId?: string) {
    const existing = await prisma.user.findFirst({
      where: { id, role: "BANK" },
      select: { id: true, displayCode: true },
    });
    if (!existing) throw new Error("BANK_NOT_FOUND");

    await prisma.user.delete({ where: { id } });

    await logger.logAudit({
      module: "BANK",
      event: BANK_EVENTS.DELETE_BANK,
      message: "Bank Deleted",
      requestId,
      metadata: { bankId: id, displayCode: existing.displayCode },
    });
  }
}

export const bankService = new BankService();