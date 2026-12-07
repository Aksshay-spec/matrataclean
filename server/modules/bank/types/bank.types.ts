// server/modules/bank/types/bank.types.ts
import type { User } from "@prisma/client";
import type { UploadedFile } from "../../../shared/imagekit/imagekit.service";

export interface CreateBankInput {
  name: string;
  email?: string;
  phoneNumber?: string;
  address: string;
  state: string;
  city: string;
}

export type UpdateBankInput = Partial<CreateBankInput> & {
  isActive?: boolean;
};

/** Optional images sent with the bank form (multipart/form-data). */
export interface BankFiles {
  signature?: UploadedFile;
  stamp?: UploadedFile;
}

/**
 * A bank as sent to clients: the User row without the password hash (always
 * null for banks, stripped anyway) and without the internal ImageKit file ids.
 */
export type BankSummary = Omit<
  User,
  "passwordHash" | "signatureFileId" | "stampFileId"
>;