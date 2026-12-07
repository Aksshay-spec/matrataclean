// server/modules/bank/utils/bankSummary.mapper.ts
import type { User } from "@prisma/client";
import type { BankSummary } from "../types/bank.types";

/** Strips the fields that must never reach the client (see `BankSummary`). */
export function toBankSummary(user: User): BankSummary {
  const { passwordHash, signatureFileId, stampFileId, ...rest } = user;
  return rest;
}