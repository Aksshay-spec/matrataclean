//server/modules/donor/validators/subAgentDonor.validator.ts
import { z } from "zod";
import { SUB_AGENT_DONOR_CALL_STATUS_VALUES } from "../types/subAgentDonor.types";

export const createSubAgentDonorSchema = z.object({
  fullName: z.string().trim().min(2),
  aadhaarNumber: z.string().trim().length(12),
  mobileNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Enter a valid 10-digit mobile number")
    .optional(),
  requestId: z.string().uuid(),
});


export const updateSubAgentDonorCallStatusSchema = z.object({
  status: z.enum(SUB_AGENT_DONOR_CALL_STATUS_VALUES, {
    message: "Invalid call status",
  }),
});

export type CreateSubAgentDonorRequest = z.infer<
  typeof createSubAgentDonorSchema
>;

export type UpdateSubAgentDonorCallStatusRequest = z.infer<
  typeof updateSubAgentDonorCallStatusSchema
>;