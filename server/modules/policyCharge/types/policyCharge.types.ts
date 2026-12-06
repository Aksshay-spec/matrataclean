// server/modules/policyCharge/types/policyCharge.types.ts
//
// NEW module — Admin-managed "Policy Payments" feature.
//
// This is intentionally decoupled from the requestDocument module:
// it does its own Prisma queries and only ever writes to the new
// policyCharge* columns on DocumentRequest (see schema.prisma). It
// never touches `status`, `platformChargePaid`, or the existing
// healthPolicy*/lifePolicy*/safetree* columns the platform's own
// SafeTree issuance flow (requestDocument.service.ts) owns — even
// though both flows call the very same SafeTree APIs (see
// server/modules/requestDocument/utils/safetree.ts, reused here
// read-only).

export interface PolicyChargeNomineeInput {
  nomineeName: string;
  nomineeRelation: string;
  nomineeDob: string; // "YYYY-MM-DD"
  nomineeGender: "Male" | "Female" | "Other";
  pinCode: string;
  centreCode?: string; // falls back to the center's displayCode if omitted
}