// server/modules/donorRequest/types/donorRequest.types.ts
export interface CreateDonorRequestInput {
  bloodGroup: string;
  remarks?: string;
}

export type UpdateDonorRequestInput = Partial<CreateDonorRequestInput>;

// CHANGED — "DOCUMENT_CREATION" added, before "PICKED_UP". A request
// can only move to DOCUMENT_CREATION once it's APPROVED, and only to
// PICKED_UP once it's DOCUMENT_CREATION (enforced in
// donorRequest.service.ts). DOCUMENT_CREATION is now the transition
// that auto-creates the billing DocumentRequest row — PICKED_UP is
// just a later, informational status with no side effects of its own.
export type RequestStatusValue =
  | "REQUESTED"
  | "PENDING"
  | "APPROVED"
  | "DOCUMENT_CREATION"
  | "PICKED_UP"
  | "ASSIGNED"
  | "IN_PROCESS"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

// Many requests × many sub-agents. Every request in requestIds gets
// assigned to every sub-agent in subAgentIds. This is the only
// sub-agent assignment shape — there is no single-request variant.
export interface BulkAssignSubAgentInput {
  requestIds: string[];
  subAgentIds: string[];
}

export interface UnassignedForSubAgentFilters {
  bloodGroup?: string;
  state?: string;
  city?: string;
}