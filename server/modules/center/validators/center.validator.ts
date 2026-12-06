//server/modules/center/validators/center.validator.ts
import { z } from "zod";

const optionalString = z
  .string()
  .optional()
  .transform((val) => (val?.trim() === "" ? undefined : val));

const optionalMobile = z
  .string()
  .optional()
  .transform((val) => (val?.trim() === "" ? undefined : val))
  .refine((val) => val === undefined || /^\d{10}$/.test(val), {
    message: "Must be a valid 10-digit mobile number",
  });

const optionalEmail = z
  .string()
  .optional()
  .transform((val) => (val?.trim() === "" ? undefined : val))
  .refine(
    (val) => val === undefined || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
    { message: "Must be a valid email address" },
  );

const businessRuleSchema = z.object({
  creditLimit: z.number().nonnegative().optional(),
  tcs: z.number().min(0).max(100).optional(),
  costPerDonor: z.number().optional(),
  costPerDonorDocument: z.number().optional(),
  // NEW — boolean flag, defaults to false if not sent
  agreedPriceIncludesPolicy: z.boolean().optional(),
});

// NEW: allowed center status values
const centerStatusEnum = z.enum([
  "PENDING",
  "ACTIVE",
  "INACTIVE",
  "SUSPENDED",
]);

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


export const updateCenterSchema = createCenterSchema.partial().extend({
  status: centerStatusEnum.optional(),
});

export type CreateCenterRequest = z.infer<typeof createCenterSchema>;
export type UpdateCenterRequest = z.infer<typeof updateCenterSchema>;