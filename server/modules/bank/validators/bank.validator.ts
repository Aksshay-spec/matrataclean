// server/modules/bank/validators/bank.validator.ts
import { z } from "zod";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const BANK_KEY = /^[A-Za-z0-9_-]{1,64}$/;
const PHONE_MESSAGE = "Enter a valid 10-digit mobile number";

const phoneNumberSchema = z
  .string()
  .trim()
  .regex(/^\d{10}$/, PHONE_MESSAGE);

export const createBankSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters"),
    email: z.string().trim().email("Enter a valid email address").optional(),
    phoneNumber: phoneNumberSchema.optional(),
    address: z.string().trim().min(5, "Address must be at least 5 characters"),
    state: z.string().trim().min(1, "State is required"),
    city: z.string().trim().min(1, "City is required"),
  })
  .refine((data) => !!data.email || !!data.phoneNumber, {
    message: "Provide at least one of email or phone number",
    path: ["email"],
  });

export const updateBankSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.string().trim().email().optional(),
  phoneNumber: phoneNumberSchema.optional(),
  address: z.string().trim().min(5).optional(),
  state: z.string().trim().min(1).optional(),
  city: z.string().trim().min(1).optional(),
  isActive: z.boolean().optional(),
});

// Assign donors to a bank. bankId = null (or "MATRATA") moves them back
// to Matrata's own data.
export const assignDonorsSchema = z.object({
  bankId: z.string().trim().min(1).nullable(),
  donorIds: z
    .array(z.string().trim().min(1))
    .min(1, "Select at least one donor")
    .max(1000),
});

// ── Dashboard theme colour ──────────────────────────────────────────────────

/** `:bankKey` in the URL — "MATRATA" or a bank id. */
export const bankKeySchema = z.string().regex(BANK_KEY, "Invalid bank.");

const isThemeColor = (value: unknown): boolean =>
  value === undefined ||
  value === null ||
  value === "" ||
  (typeof value === "string" && HEX_COLOR.test(value));

/**
 * Body of PUT /themes/:bankKey.
 * `color` is a "#rrggbb" string, or null / "" / missing to reset the bank to
 * the default theme. The parsed value is lower-cased, or null for a reset.
 */
export const saveThemeSchema = z.object({
  color: z
    .custom<string | null | undefined>(
      isThemeColor,
      "Color must be a hex value like #1e3a8a.",
    )
    .transform((value) => (value ? value.toLowerCase() : null)),
});

export type CreateBankRequest = z.infer<typeof createBankSchema>;
export type UpdateBankRequest = z.infer<typeof updateBankSchema>;
export type AssignDonorsRequest = z.infer<typeof assignDonorsSchema>;
export type SaveThemeRequest = z.infer<typeof saveThemeSchema>;