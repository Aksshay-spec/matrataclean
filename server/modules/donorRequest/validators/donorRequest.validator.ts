// server/modules/donorRequest/validators/donorRequest.validator.ts
import { z } from "zod";

export const BLOOD_GROUPS = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
] as const;

export const createDonorRequestSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS, {
    message: "Blood group is required.",
  }),
  remarks: z.string().optional(),
});

export const updateDonorRequestSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  remarks: z.string().optional(),
});

export const updateRequestStatusSchema = z
  .object({
    status: z.enum([
      "REQUESTED",
      "PENDING",
      "APPROVED",
      "DOCUMENT_CREATION",
      "PICKED_UP",
      "ASSIGNED",
      "IN_PROCESS",
      "COMPLETED",
      "REJECTED",
      "CANCELLED",
    ]),
    remarks: z.string().optional(),
    donorId: z.string().uuid().optional(),
    // NEW — the bank the admin has applied in the top bar when approving
    // ("MATRATA" / empty = Matrata's own). Only used for APPROVED.
    bankId: z.string().trim().optional(),
  })
  .refine((data) => data.status !== "APPROVED" || !!data.donorId, {
    message: "Please assign a donor before approving this request.",
    path: ["donorId"],
  })
  // NEW — requirement #1: cancelling a request always needs a reason.
  // That reason is stored as this transition's RequestHistory.remarks,
  // which is exactly what powers the flow timeline (requirement #3).
  .refine(
    (data) => data.status !== "CANCELLED" || !!data.remarks?.trim(),
    {
      message: "Please provide a reason for cancelling this request.",
      path: ["remarks"],
    },
  );

// Every selected request will be assigned to every selected sub-agent
// (full cross-product) via the dedicated Assign Sub-Agent page — there
// is no single-request assign schema anymore.
export const bulkAssignSubAgentSchema = z.object({
  requestIds: z.array(z.string().uuid()).min(1, "Select at least one request."),
  subAgentIds: z
    .array(z.string().uuid())
    .min(1, "Select at least one sub-agent."),
});

export type CreateDonorRequestPayload = z.infer<
  typeof createDonorRequestSchema
>;
export type UpdateDonorRequestPayload = z.infer<
  typeof updateDonorRequestSchema
>;
export type BulkAssignSubAgentPayload = z.infer<typeof bulkAssignSubAgentSchema>;