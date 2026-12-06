// server/modules/profile/validators/profile.validator.ts
import { z } from "zod";

export const updateProfileSchema = z.object({
  phoneNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Enter a valid 10-digit mobile number")
    .optional()
    .or(z.literal("")),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .optional()
    .or(z.literal("")),
  address: z
    .string()
    .trim()
    .min(5, "Address must be at least 5 characters")
    .optional(),
  state: z.string().trim().min(1, "State is required").optional(),
  city: z.string().trim().min(1, "City is required").optional(),
});

export type UpdateProfileRequest = z.infer<typeof updateProfileSchema>;