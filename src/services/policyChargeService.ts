// frontend/src/services/policyChargeService.ts
//
// NEW — Admin "Policy Payments" feature. Talks only to the new
// /api/policy-charges routes (separate backend module); does not
// touch adminDonorRequestService.ts or requestDocumentService.ts.
//
// The policy-charge payment status shown here comes from real SafeTree
// API responses (API 2 "create_ivf_policy" for the payment links, API 3
// "get_policy_info" for payment/issuance status) stored on the
// DocumentRequest by the backend — not a manual toggle.

import { api } from "@/lib/api";
import {
  mapHistoryEntry,
  type DonorRequestStatus,
  type RequestHistoryEntry,
} from "@/lib/donorRequestStatus";

export type PolicyChargeDocumentRequestStatus =
  | "PENDING"
  | "POLICY_PROPOSAL_CREATED"
  | "POLICY_CHARGE_PAID";

// One SafeTree sub-policy's (health or life) last known status, as
// reported by API 3 (get_policy_info).
export type SafeTreeSubPolicy = {
  status: string | null; // e.g. "Issued", "Pending", "Payment Pending"
  policyNo: string | null;
  startDate: string | null;
  endDate: string | null;
  sumInsured: string | null;
  premium: string | null;
  pdfUrl: string | null;
};

export type PolicyPaymentDocumentRequest = {
  id: string;
  displayCode: string;
  policyChargeAmount: string | number | null;
  policyChargePaid: boolean;
  policyChargeStatus: PolicyChargeDocumentRequestStatus;
  policyChargePaidAt?: string | null;

  safetreeInsuredPersonId: string | null;
  healthPaymentLink: string | null;
  lifePaymentLink: string | null;
  safetreeProposalCreatedAt: string | null;
  safetreeLastError: string | null;
  safetreeLastCheckedAt: string | null;

  healthPolicy: SafeTreeSubPolicy;
  lifePolicy: SafeTreeSubPolicy;

  donor?: PolicyPaymentDonor | null;
};

export type PolicyPaymentCenter = {
  id: string;
  centerName: string;
  displayCode: string;
};

export type PolicyPaymentDonor = {
  id: string;
  displayCode: string;
  fullName: string;
  aadhaarNumber: string;
  // NEW — lets the "Pay Policy Charge" page auto-fill the nominee name
  // when the donor's spouse was marked as nominee at donor-creation time.
  spouseName?: string | null;
  isSpouseNominee?: boolean;
  // NEW — nominee details saved on the donor form (Add Donor). The admin
  // "Pay Policy Charge" page pre-fills its nominee inputs from these; the
  // admin can still edit every one of them before submitting.
  nomineeName?: string | null;
  nomineeRelation?: string | null;
  nomineeDob?: string | null; // "YYYY-MM-DD"
  nomineeGender?: string | null; // "Male" | "Female" | "Other"
  nomineePinCode?: string | null;
};

export type PolicyPaymentRequest = {
  id: string;
  displayCode: string;
  centerId: string;
  status: DonorRequestStatus;
  bloodGroup?: string | null;
  createdAt: string;
  updatedAt: string;
  center?: PolicyPaymentCenter;
  donor?: PolicyPaymentDonor | null;
  history: RequestHistoryEntry[];
  // The (at most one) DocumentRequest auto-created for this DonorRequest
  // when it was marked Picked Up — null if it hasn't been picked up yet.
  documentRequest: PolicyPaymentDocumentRequest | null;
};

function mapDocumentRequest(raw: any): PolicyPaymentDocumentRequest {
  return {
    id: raw.id,
    displayCode: raw.displayCode,
    policyChargeAmount: raw.policyChargeAmount ?? null,
    policyChargePaid: !!raw.policyChargePaid,
    policyChargeStatus: raw.policyChargeStatus,
    policyChargePaidAt: raw.policyChargePaidAt ?? null,

    safetreeInsuredPersonId: raw.policyChargeSafetreeInsuredPersonId ?? null,
    healthPaymentLink: raw.policyChargeHealthPaymentLink ?? null,
    lifePaymentLink: raw.policyChargeLifePaymentLink ?? null,
    safetreeProposalCreatedAt: raw.policyChargeSafetreeProposalCreatedAt ?? null,
    safetreeLastError: raw.policyChargeSafetreeLastError ?? null,
    safetreeLastCheckedAt: raw.policyChargeSafetreeLastCheckedAt ?? null,

    healthPolicy: {
      status: raw.policyChargeHealthPolicyStatus ?? null,
      policyNo: raw.policyChargeHealthPolicyNo ?? null,
      startDate: raw.policyChargeHealthPolicyStartDate ?? null,
      endDate: raw.policyChargeHealthPolicyEndDate ?? null,
      sumInsured: raw.policyChargeHealthPolicySumInsured ?? null,
      premium: raw.policyChargeHealthPolicyPremium ?? null,
      pdfUrl: raw.policyChargeHealthPolicyPdfUrl ?? null,
    },
    lifePolicy: {
      status: raw.policyChargeLifePolicyStatus ?? null,
      policyNo: raw.policyChargeLifePolicyNo ?? null,
      startDate: raw.policyChargeLifePolicyStartDate ?? null,
      endDate: raw.policyChargeLifePolicyEndDate ?? null,
      sumInsured: raw.policyChargeLifePolicySumInsured ?? null,
      premium: raw.policyChargeLifePolicyPremium ?? null,
      pdfUrl: raw.policyChargeLifePolicyPdfUrl ?? null,
    },

    donor: raw.donor ?? null,
  };
}

function mapPolicyPaymentRequest(raw: any): PolicyPaymentRequest {
  return {
    id: raw.id,
    displayCode: raw.displayCode,
    centerId: raw.centerId,
    status: raw.status,
    bloodGroup: raw.bloodGroup ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    center: raw.center
      ? {
          id: raw.center.id,
          centerName: raw.center.centerName,
          displayCode: raw.center.displayCode,
        }
      : undefined,
    donor: raw.donor ?? null,
    history: (raw.history ?? []).map(mapHistoryEntry),
    documentRequest: raw.documentRequest
      ? mapDocumentRequest(raw.documentRequest)
      : null,
  };
}

export type PolicyChargeNomineeInput = {
  nomineeName: string;
  nomineeRelation: string;
  nomineeDob: string; // "YYYY-MM-DD"
  nomineeGender: "Male" | "Female" | "Other";
  pinCode: string;
};

export const policyChargeService = {
  async list(): Promise<PolicyPaymentRequest[]> {
    const response = await api.get("/policy-charges");
    const rows: any[] = response.data?.data ?? [];
    return rows.map(mapPolicyPaymentRequest);
  },

  async getDocumentRequestForPayment(
    documentRequestId: string,
  ): Promise<PolicyPaymentDocumentRequest | null> {
    try {
      const response = await api.get(
        `/policy-charges/document-request/${documentRequestId}`,
      );
      return response.data?.data ? mapDocumentRequest(response.data.data) : null;
    } catch {
      return null;
    }
  },

  /**
   * Submits the nominee form -> backend calls SafeTree API 1 + API 2 ->
   * returns the request with Health/Life payment links populated.
   */
  async initiate(
    documentRequestId: string,
    nominee: PolicyChargeNomineeInput,
  ): Promise<PolicyPaymentDocumentRequest> {
    const response = await api.post(
      `/policy-charges/${documentRequestId}/pay`,
      nominee,
    );
    return mapDocumentRequest(response.data.data);
  },

  /**
   * Manually triggers a SafeTree API 3 (get_policy_info) status check
   * for one request — the same call the backend cron makes on a
   * schedule.
   */
  async refreshStatus(
    documentRequestId: string,
  ): Promise<PolicyPaymentDocumentRequest> {
    const response = await api.post(
      `/policy-charges/${documentRequestId}/refresh-status`,
    );
    return mapDocumentRequest(response.data.data);
  },
};