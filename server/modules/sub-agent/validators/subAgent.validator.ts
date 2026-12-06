// server/modules/sub-agent/validators/subAgent.validator.ts
import { z } from "zod";

// Same rule enforced client-side: >=6 chars, 1 upper, 1 lower, 1 number,
// 1 special char. Kept in sync manually with SubAgentCreate.tsx's regex.
const PASSWORD_RULE_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/;
const PASSWORD_RULE_MESSAGE =
  "Password must have at least 6 characters, 1 uppercase, 1 lowercase, 1 number & 1 special character";

export const createSubAgentSchema = z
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
    // Required — admin types this in; no auto-generation.
    password: z.string().regex(PASSWORD_RULE_REGEX, PASSWORD_RULE_MESSAGE),
    // Required — the commission this sub-agent earns per donor they bring in.
    // Kept in its own SubAgentBusinessRule row, not on BusinessRule.
    commissionPerDonor: z.coerce
      .number()
      .min(0, "Commission must be 0 or greater"),
  })
  .refine((data) => !!data.email || !!data.phoneNumber, {
    message: "Provide at least one of email or phone number",
    path: ["email"],
  });

export const updateSubAgentSchema = z.object({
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
  commissionPerDonor: z.coerce
    .number()
    .min(0, "Commission must be 0 or greater")
    .optional(),
});

export type CreateSubAgentRequest = z.infer<typeof createSubAgentSchema>;
export type UpdateSubAgentRequest = z.infer<typeof updateSubAgentSchema>;