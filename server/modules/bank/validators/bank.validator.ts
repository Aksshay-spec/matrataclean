// server/modules/bank/validators/bank.validator.ts
import { z } from "zod";

export const createBankSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters"),
    email: z.string().trim().email("Enter a valid email address").optional(),
    phoneNumber: z
      .string()
      .trim()
      .regex(/^\d{10}$/, "Enter a valid 10-digit mobile number")
      .optional(),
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
  phoneNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Enter a valid 10-digit mobile number")
    .optional(),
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

export type AssignDonorsRequest = z.infer<typeof assignDonorsSchema>;
export type CreateBankRequest = z.infer<typeof createBankSchema>;
export type UpdateBankRequest = z.infer<typeof updateBankSchema>;