// server/modules/policyCharge/validators/policyCharge.validator.ts
import { z } from "zod";

// Nominee details collected on the "Pay Policy Charge" form. This
// mirrors requestDocument's issueInsurancePolicySchema shape (same
// fields SafeTree's proposal API needs) but is its own schema so the
// two features can evolve independently.
export const policyChargeNomineeSchema = z.object({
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

export type PolicyChargeNomineePayload = z.infer<
  typeof policyChargeNomineeSchema
>;