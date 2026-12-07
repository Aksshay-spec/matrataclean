// server/modules/bank/utils/extractBankFiles.ts
import type { Request } from "express";
import type { UploadedFile } from "../../../shared/imagekit/imagekit.service";
import { ALLOWED_BANK_IMAGE_TYPES } from "../constants/bank.constants";
import { bankErrors } from "../errors/bank.errors";
import type { BankFiles } from "../types/bank.types";

/**
 * Pulls the optional `signature` / `stamp` images out of a multipart request.
 * Throws a 400 if either of them is not a JPG / PNG image.
 */
export function extractBankFiles(req: Request): BankFiles {
  const uploaded = req.files as Record<string, UploadedFile[]> | undefined;
  const signature = uploaded?.signature?.[0];
  const stamp = uploaded?.stamp?.[0];

  for (const file of [signature, stamp]) {
    if (file && !ALLOWED_BANK_IMAGE_TYPES.includes(file.mimetype)) {
      throw bankErrors.invalidFileType();
    }
  }

  const files: BankFiles = {};
  if (signature) files.signature = signature;
  if (stamp) files.stamp = stamp;
  return files;
}