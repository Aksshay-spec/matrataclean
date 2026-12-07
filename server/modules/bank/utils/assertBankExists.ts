// server/modules/bank/utils/assertBankExists.ts
import { prisma } from "../../../config/db";
import { bankErrors } from "../errors/bank.errors";

/** Throws a 404 "Bank not found." unless `bankId` belongs to a BANK account. */
export async function assertBankExists(bankId: string): Promise<void> {
  const bank = await prisma.user.findFirst({
    where: { id: bankId, role: "BANK" },
    select: { id: true },
  });
  if (!bank) throw bankErrors.bankNotFound();
}