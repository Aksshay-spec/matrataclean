// server/modules/bank/services/bank.service.ts
//
// Bank (Sub-Admin) accounts: create, read, update, delete.
// Donor-related work lives in `bankDonor.service.ts`, theme colours in
// `bankTheme.service.ts`, image uploads in `bankFiles.service.ts`.
import { randomUUID } from "crypto";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { BANK_EVENTS } from "../../../shared/logger/events/bank.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import { bankErrors } from "../errors/bank.errors";
import type {
  BankFiles,
  BankSummary,
  CreateBankInput,
  UpdateBankInput,
} from "../types/bank.types";
import { toBankSummary } from "../utils/bankSummary.mapper";
import { bankFilesService } from "./bankFiles.service";

/** Prisma "unique constraint failed" (duplicate email / phone number). */
function isUniqueConstraintError(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === "P2002";
}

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
  ): Promise<BankSummary> {
    const id = randomUUID();

    let bank;
    try {
      bank = await prisma.user.create({
        data: {
          id,
          displayCode: generateDisplayCode(id, "BANK"),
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
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        await logger.logFailed({
          module: "BANK",
          event: BANK_EVENTS.DUPLICATE_CONTACT,
          message: "Duplicate email or phone number",
          requestId,
          metadata: { email: payload.email, phoneNumber: payload.phoneNumber },
        });
        throw bankErrors.contactAlreadyExists();
      }
      throw error;
    }

    // Upload signature / stamp (if any). If that fails, remove the
    // just-created bank so we never leave a half-created record behind.
    let finalBank = bank;
    if (files?.signature || files?.stamp) {
      try {
        const fileColumns = await bankFilesService.upload(
          bank.id,
          files,
          requestId,
        );
        finalBank = await prisma.user.update({
          where: { id: bank.id },
          data: fileColumns,
        });
      } catch (error) {
        await prisma.user.delete({ where: { id: bank.id } }).catch(() => {});
        throw error;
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

    return toBankSummary(finalBank);
  }

  /** True if another account already uses this email / phone number. */
  async checkContactExists(
    email?: string,
    phoneNumber?: string,
    excludeId?: string,
  ): Promise<boolean> {
    const matches: Array<{ email?: string; phoneNumber?: string }> = [];
    if (email) matches.push({ email });
    if (phoneNumber) matches.push({ phoneNumber });
    if (matches.length === 0) return false;

    const user = await prisma.user.findFirst({
      where: {
        OR: matches,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });
    return user !== null;
  }

  async getAllBanks(): Promise<BankSummary[]> {
    const banks = await prisma.user.findMany({
      where: { role: "BANK" },
      orderBy: { createdAt: "desc" },
    });
    return banks.map(toBankSummary);
  }

  async getBankById(id: string): Promise<BankSummary | null> {
    const bank = await prisma.user.findFirst({
      where: { id, role: "BANK" },
    });
    return bank ? toBankSummary(bank) : null;
  }

  async updateBank(
    id: string,
    payload: UpdateBankInput,
    requestId?: string,
    files?: BankFiles,
  ): Promise<BankSummary> {
    const existing = await prisma.user.findFirst({
      where: { id, role: "BANK" },
    });
    if (!existing) throw bankErrors.bankNotFound();

    // Upload new images first; the replaced ones are removed from ImageKit
    // only after the row has been updated successfully.
    const fileColumns = await bankFilesService.upload(id, files, requestId);

    let bank;
    try {
      bank = await prisma.user.update({
        where: { id },
        data: { ...payload, ...fileColumns },
      });
    } catch (error) {
      // The new images are not referenced by anything now — clean them up.
      await bankFilesService.deleteMany(
        [fileColumns.signatureFileId, fileColumns.stampFileId],
        requestId,
      );
      if (isUniqueConstraintError(error)) {
        throw bankErrors.contactAlreadyExists();
      }
      throw error;
    }

    await bankFilesService.deleteMany(
      [
        fileColumns.signatureFileId ? existing.signatureFileId : null,
        fileColumns.stampFileId ? existing.stampFileId : null,
      ],
      requestId,
    );

    await logger.logAudit({
      module: "BANK",
      event: BANK_EVENTS.UPDATE_BANK,
      message: "Bank Updated",
      requestId,
      metadata: { bankId: bank.id },
    });

    return toBankSummary(bank);
  }

  async deleteBank(id: string, requestId?: string): Promise<void> {
    const existing = await prisma.user.findFirst({
      where: { id, role: "BANK" },
      select: {
        id: true,
        displayCode: true,
        signatureFileId: true,
        stampFileId: true,
      },
    });
    if (!existing) throw bankErrors.bankNotFound();

    // The bank's dashboard theme row is keyed by its id — remove it as well.
    await prisma.$transaction([
      prisma.user.delete({ where: { id } }),
      prisma.bankTheme.deleteMany({ where: { bankKey: id } }),
    ]);

    await bankFilesService.deleteMany(
      [existing.signatureFileId, existing.stampFileId],
      requestId,
    );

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