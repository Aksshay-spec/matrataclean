// server/shared/utils/prismaErrors.ts

/** Prisma "unique constraint failed" (e.g. duplicate email / phone number). */
export function isUniqueConstraintError(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === "P2002";
}