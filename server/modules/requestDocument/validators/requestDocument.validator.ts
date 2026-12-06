//server/modules/requestDocument/validators/requestDocument.validator.ts
import { z } from "zod";

export const verifyDonorAadhaarSchema = z.object({
  aadhaarNumber: z
    .string()
    .trim()
    .regex(/^\d{12}$/, "Aadhaar number must be exactly 12 digits."),
});

export const createDocumentRequestSchema = z.object({
  donorId: z.string().uuid("Invalid donor id."),
});

export const initiateChargeSchema = z.object({
  returnUrl: z.string().url().optional(),
});

export const choosePolicySourceSchema = z.object({
  policySource: z.enum(["PLATFORM", "SELF_UPLOADED"]),
});

export const reviewPolicyDocumentSchema = z.object({
  status: z.enum(["APPROVED", "REJECTED"]),
  policyId: z.string().trim().min(1, "Policy ID is required."),
  remarks: z.string().trim().max(500).optional(),
});

// NEW — nominee/PIN details SafeTree needs that aren't captured anywhere
// on the Donor model. Collected once, right before we call SafeTree API 2.
export const issueInsurancePolicySchema = z.object({
  nomineeName: z.string().trim().min(1, "Nominee name is required."),
  nomineeRelation: z.string().trim().min(1, "Nominee relation is required."),
  nomineeDob: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Nominee DOB must be in YYYY-MM-DD format."),
  nomineeGender: z.enum(["Male", "Female", "Other"]),
  pinCode: z.string().trim().regex(/^\d{6}$/, "PIN code must be 6 digits."),
  centreCode: z.string().trim().optional(),
});

export type VerifyDonorAadhaarPayload = z.infer<typeof verifyDonorAadhaarSchema>;
export type CreateDocumentRequestPayload = z.infer<typeof createDocumentRequestSchema>;
export type ChoosePolicySourcePayload = z.infer<typeof choosePolicySourceSchema>;
export type ReviewPolicyDocumentPayload = z.infer<typeof reviewPolicyDocumentSchema>;
export type IssueInsurancePolicyPayload = z.infer<typeof issueInsurancePolicySchema>;