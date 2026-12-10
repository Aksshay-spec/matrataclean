// server/shared/utils/prismaErrors.ts
//
// Readable checks for the Prisma errors that services turn into proper
// HTTP responses (409 / 404) instead of a generic 500.

function errorCode(error: unknown): string | undefined {
  return (error as { code?: string } | null)?.code;
}

/** "Unique constraint failed" (e.g. duplicate email / phone number). */
export function isUniqueConstraintError(error: unknown): boolean {
  return errorCode(error) === "P2002";
}

/** "Record to update / delete does not exist". */
export function isRecordNotFoundError(error: unknown): boolean {
  return errorCode(error) === "P2025";
}

/** "Foreign key constraint failed" — other rows still point at this one. */
export function isForeignKeyConstraintError(error: unknown): boolean {
  return errorCode(error) === "P2003";
}