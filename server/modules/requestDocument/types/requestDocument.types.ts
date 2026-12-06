//server/modules/requestDocument/types/requestDocument.types.ts
export interface VerifyDonorAadhaarInput {
  aadhaarNumber: string;
}

export interface CreateDocumentRequestInput {
  donorId: string;
}

export type DocumentRequestStatusValue =
  | "PENDING"
  | "PLATFORM_CHARGE_PAID"
  | "POLICY_CHARGE_PAID"
  | "COMPLETED"
  | "CANCELLED";