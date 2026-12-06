// server/modules/auth/utils/resetToken.ts
import { createHash, randomBytes } from "crypto";

/** A password-reset link stays valid for 30 minutes. */
export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

/** Random token that goes into the e-mailed link. */
export function generateResetToken(): string {
  return randomBytes(32).toString("hex");
}

/** Only this hash is stored in the DB, never the raw token. */
export function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}