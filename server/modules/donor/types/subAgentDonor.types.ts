//server/modules/donor/types/subAgentDonor.types.ts
export interface CreateSubAgentDonorInput {
  fullName: string;
  aadhaarNumber: string;
  mobileNumber?: string;
  requestId: string;
}

export const SUB_AGENT_DONOR_CALL_STATUS_VALUES = [
  "CALL_DONE",
  "FOLLOW_UP",
] as const;

/**
 * Who's creating this SubAgentDonor row. centerId/bloodGroup are
 * intentionally NOT here — they're resolved server-side in the service
 * from the DonorRequest itself, never trusted from the client.
 */
export interface SubAgentDonorAttribution {
  subAgentId: string;
}

export type SubAgentDonorCallStatusValue =
  (typeof SUB_AGENT_DONOR_CALL_STATUS_VALUES)[number];

export interface UpdateSubAgentDonorCallStatusInput {
  status: SubAgentDonorCallStatusValue;
}