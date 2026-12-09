// server/modules/inhouse-member/validators/inhouseMember.validator.ts
import { z } from "zod";

const PASSWORD_RULE_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/;
const PASSWORD_RULE_MESSAGE =
  "Password must have at least 6 characters, 1 uppercase, 1 lowercase, 1 number & 1 special character";

// One field set shared by the create AND update schemas, so they can't drift.
const memberFields = {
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

// A member needs at least one way to be contacted.
const hasEmailOrPhone = (data: { email?: string; phoneNumber?: string }) =>
  !!data.email || !!data.phoneNumber;

const EMAIL_OR_PHONE_REQUIRED = {
  message: "Provide at least one of email or phone number",
  path: ["email"],
};

// ADMIN — creates an Agent or a Sub-Agent; the role is sent by the client.
export const createInHouseMemberSchema = z
  .object({
    role: z.enum(["AGENT", "SUB_AGENT"], { error: "Role is required" }),
    ...memberFields,
  })
  .refine(hasEmailOrPhone, EMAIL_OR_PHONE_REQUIRED);

// AGENT — creates a Sub-Agent under themselves. There is no role field at
// all; the service always makes it a SUB_AGENT.
export const createSubAgentByAgentSchema = z
  .object(memberFields)
  .refine(hasEmailOrPhone, EMAIL_OR_PHONE_REQUIRED);

// Update — every field optional; the password and role can't be changed here.
export const updateInHouseMemberSchema = z
  .object(memberFields)
  .omit({ password: true })
  .partial()
  .extend({ isActive: z.boolean().optional() });

export type CreateInHouseMemberRequest = z.infer<
  typeof createInHouseMemberSchema
>;
export type CreateSubAgentByAgentRequest = z.infer<
  typeof createSubAgentByAgentSchema
>;
export type UpdateInHouseMemberRequest = z.infer<
  typeof updateInHouseMemberSchema
>;