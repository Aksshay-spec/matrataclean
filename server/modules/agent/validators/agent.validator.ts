// server/modules/agent/validators/agent.validator.ts
import { z } from "zod";

export const createAgentSchema = z
  .object({
    name: z.string().trim().min(2, "Name must be at least 2 characters"),
    email: z.string().trim().email("Enter a valid email address").optional(),
    phoneNumber: z
      .string()
      .trim()
      .regex(/^\d{10}$/, "Enter a valid 10-digit mobile number")
      .optional(),
    // Required — admin types this in; no auto-generation.
    password: z.string().min(6, "Password must be at least 6 characters"),
  })
  .refine((data) => !!data.email || !!data.phoneNumber, {
    message: "Provide at least one of email or phone number",
    path: ["email"],
  });

export const updateAgentSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.string().trim().email().optional(),
  phoneNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Enter a valid 10-digit mobile number")
    .optional(),
  isActive: z.boolean().optional(),
});

export type CreateAgentRequest = z.infer<typeof createAgentSchema>;
export type UpdateAgentRequest = z.infer<typeof updateAgentSchema>;