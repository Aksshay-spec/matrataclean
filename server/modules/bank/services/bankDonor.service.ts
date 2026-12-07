// server/modules/bank/services/bankDonor.service.ts
//
// Everything that connects banks and donors: per-bank dashboard numbers and
// moving donors between banks (or back to Matrata's own data).
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { BANK_EVENTS } from "../../../shared/logger/events/bank.events";
import { MATRATA_BANK_ID } from "../constants/bank.constants";
import { assertBankExists } from "../utils/assertBankExists";

class BankDonorService {
  /**
   * Donor counts for the dashboard.
   *  - bankId === "MATRATA" -> Matrata's own donors (bankId IS NULL)
   *  - otherwise            -> the donors that belong to that bank
   */
  async getDashboardStats(bankId: string) {
    const isMatrata = bankId === MATRATA_BANK_ID;
    if (!isMatrata) await assertBankExists(bankId);

    const scope = isMatrata ? { bankId: null } : { bankId };

    const [total, pending, approved, assigned] = await Promise.all([
      prisma.donor.count({ where: scope }),
      prisma.donor.count({ where: { ...scope, status: "PENDING" } }),
      prisma.donor.count({ where: { ...scope, status: "APPROVED" } }),
      prisma.donor.count({ where: { ...scope, status: "ASSIGNED" } }),
    ]);

    return { total, pending, approved, assigned };
  }

  /** Every donor with the bank it currently belongs to (for the assign screen). */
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

  /** `bankId` null (or "MATRATA") moves the donors back to Matrata. */
  async assignDonors(
    bankId: string | null,
    donorIds: string[],
    requestId?: string,
  ): Promise<{ updated: number }> {
    const targetBankId = bankId === MATRATA_BANK_ID ? null : bankId;
    if (targetBankId) await assertBankExists(targetBankId);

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
}

export const bankDonorService = new BankDonorService();