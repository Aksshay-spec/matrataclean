// server/modules/center/validators/center.validator.ts
import { z } from "zod";
import { CENTER_STATUSES } from "../constants/center.constants";

/** "" (or only spaces) means "not provided". */
const blankToUndefined = (value: string | undefined) =>
  value === "" ? undefined : value;

const optionalString = z
  .string()
  .trim()
  .optional()
  .transform(blankToUndefined);

const optionalMobile = z
  .string()
  .trim()
  .optional()
  .transform(blankToUndefined)
  .refine((value) => value === undefined || /^\d{10}$/.test(value), {
    message: "Must be a valid 10-digit mobile number",
  });

const optionalEmail = z
  .string()
  .trim()
  .optional()
  .transform(blankToUndefined)
  .refine(
    (value) => value === undefined || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
    { message: "Must be a valid email address" },
  );

// Pricing and credit rules for the center.
const businessRuleSchema = z.object({
  creditLimit: z.number().nonnegative().optional(),
  tcs: z.number().min(0).max(100).optional(),
  costPerDonor: z.number().optional(),
  costPerDonorDocument: z.number().optional(),
  // Defaults to false when not sent.
  agreedPriceIncludesPolicy: z.boolean().optional(),
});

export const createCenterSchema = z.object({
  centerName: z
    .string()
    .trim()
    .min(2, "Center name must be at least 2 characters"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  doctorName: optionalString,
  counsellorName: optionalString,
  contactPerson: optionalString,
  mobileNumber: optionalMobile,
  email: optionalEmail,
  address: optionalString,
  city: optionalString,
  state: optionalString,
  businessRule: businessRuleSchema.optional(),
});

// Every field optional; `status` can be changed here as well.
export const updateCenterSchema = createCenterSchema.partial().extend({
  status: z.enum(CENTER_STATUSES).optional(),
});

export type CreateCenterRequest = z.infer<typeof createCenterSchema>;
export type UpdateCenterRequest = z.infer<typeof updateCenterSchema>;