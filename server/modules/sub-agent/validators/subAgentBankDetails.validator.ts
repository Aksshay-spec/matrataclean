// server/modules/sub-agent/validators/subAgentBankDetails.validator.ts
import { z } from "zod";

// Every field optional individually, but at least one full payout method
// (account number + IFSC, or UPI) must be present. This validates a
// single NEW account being added — there is no "edit" schema because
// existing accounts are immutable once created.
export const subAgentBankDetailsSchema = z
  .object({
    accountHolderName: z.string().trim().min(2, "Enter the account holder's name").optional(),
    bankName: z.string().trim().min(2, "Enter a valid bank name").optional(),
    accountNumber: z
      .string()
      .trim()
      .regex(/^\d{9,18}$/, "Enter a valid account number (9-18 digits)")
      .optional(),
    ifscCode: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid IFSC code (e.g. HDFC0001234)")
      .optional(),
    branchName: z.string().trim().min(2, "Enter a valid branch name").optional(),
    upiId: z
      .string()
      .trim()
      .regex(/^[\w.\-]{2,256}@[a-zA-Z]{2,64}$/, "Enter a valid UPI ID (e.g. name@upi)")
      .optional(),
  })
  .refine(
    (data) => (data.accountNumber && data.ifscCode) || data.upiId,
    {
      message: "Provide either bank account + IFSC, or a UPI ID",
      path: ["upiId"],
    },
  );

export type SubAgentBankDetailsRequest = z.infer<typeof subAgentBankDetailsSchema>;