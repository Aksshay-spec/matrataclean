// server/modules/inhouse-member/validators/inhouseMember.validator.ts
import { z } from "zod";

const PASSWORD_RULE_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/;
const PASSWORD_RULE_MESSAGE =
  "Password must have at least 6 characters, 1 uppercase, 1 lowercase, 1 number & 1 special character";

// Shared field set — kept in one place so admin + agent schemas can't drift.
const baseMemberFields = {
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
  password: z.string().regex(PASSWORD_RULE_REGEX, PASSWORD_RULE_MESSAGE),
  commissionPerDonor: z.coerce
    .number()
    .min(0, "Commission must be 0 or greater")
    .optional(),
};

// ADMIN — creates Agent or Sub-Agent, role is client-supplied.
export const createInHouseMemberSchema = z
  .object({
    role: z
      .enum(["AGENT", "SUB_AGENT"])
      .refine((value) => value === "AGENT" || value === "SUB_AGENT", {
        message: "Role is required",
      }),
    ...baseMemberFields,
  })
  .refine((data) => !!data.email || !!data.phoneNumber, {
    message: "Provide at least one of email or phone number",
    path: ["email"],
  });

// AGENT — creates a Sub-Agent under themselves. No role field at all;
// the controller forces role = SUB_AGENT before calling the service.
export const createSubAgentByAgentSchema = z
  .object({ ...baseMemberFields })
  .refine((data) => !!data.email || !!data.phoneNumber, {
    message: "Provide at least one of email or phone number",
    path: ["email"],
  });

export const updateInHouseMemberSchema = z.object({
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

export type CreateInHouseMemberRequest = z.infer<
  typeof createInHouseMemberSchema
>;
export type CreateSubAgentByAgentRequest = z.infer<
  typeof createSubAgentByAgentSchema
>;
export type UpdateInHouseMemberRequest = z.infer<
  typeof updateInHouseMemberSchema
>;