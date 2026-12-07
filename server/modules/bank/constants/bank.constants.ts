// server/modules/bank/constants/bank.constants.ts

/**
 * Special "bank id" meaning Matrata's own data (donors with `bankId = null`).
 * Used by the dashboard stats, the donor assignment and the theme colours.
 */
export const MATRATA_BANK_ID = "MATRATA";

/** Image types accepted for a bank's signature and stamp. */
export const ALLOWED_BANK_IMAGE_TYPES = ["image/jpeg", "image/png"];