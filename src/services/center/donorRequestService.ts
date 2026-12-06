// frontend/src/services/center/donorRequestService.ts
import { api } from "@/lib/api";
import {
  mapHistoryEntry,
  type DonorRequestStatus,
  type RequestHistoryEntry,
} from "@/lib/donorRequestStatus";

export { type DonorRequestStatus };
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

export type AssignedDonor = {
  id: string;
  displayCode: string;
  fullName: string;
  aadhaarNumber: string;
};

// NEW — the (at most one) DocumentRequest auto-created for this
// DonorRequest, surfaced here purely so the center's Request List can
// show live Platform Charge / Policy Charge status. Kept intentionally
// minimal (no payment history, no SafeTree fields) — that richer detail
// still lives on requestDocumentService / policyChargeService for the
// pages that actually need it.
export type DonorRequestDocumentCharge = {
  id: string;
  status: string;
  platformChargePaid: boolean;
  policyChargePaid: boolean;
  // NEW — true once the center chose "Use Credit Limit" on
  // DocumentPlatformChargeGate.tsx for this request's DocumentRequest.
  paidUsingCredit: boolean;
};

export type DonorRequest = {
  id: string;
  displayCode: string;
  centerId: string;
  requestedById?: string | null;
  donorId?: string | null;
  status: DonorRequestStatus;
  bloodGroup?: string | null;
  remarks?: string | null;
  createdAt: string;
  updatedAt: string;
  center?: { id: string; centerName: string; displayCode: string };
  donor?: AssignedDonor | null;
  // NEW — requirement #3.
  history: RequestHistoryEntry[];
  // NEW — null until the request has been picked up and a
  // DocumentRequest has been auto-created for it; the Request List
  // renders "Pending" for both charges whenever this is null.
  documentRequest?: DonorRequestDocumentCharge | null;
};

export type CreateDonorRequestPayload = {
  bloodGroup: string;
  remarks?: string;
};

function mapDonorRequest(raw: any): DonorRequest {
  return {
    id: raw.id,
    displayCode: raw.displayCode,
    centerId: raw.centerId,
    requestedById: raw.requestedById ?? null,
    donorId: raw.donorId ?? null,
    status: raw.status,
    bloodGroup: raw.bloodGroup ?? null,
    remarks: raw.remarks ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    center: raw.center,
    donor: raw.donor ?? null,
    history: (raw.history ?? []).map(mapHistoryEntry),
    documentRequest: raw.documentRequest
      ? {
          id: raw.documentRequest.id,
          status: raw.documentRequest.status,
          platformChargePaid: !!raw.documentRequest.platformChargePaid,
          policyChargePaid: !!raw.documentRequest.policyChargePaid,
          paidUsingCredit: !!raw.documentRequest.paidUsingCredit,
        }
      : null,
  };
}

export const donorRequestService = {
  async list(): Promise<DonorRequest[]> {
    const response = await api.get("/donor-requests");
    const requests: any[] = response.data?.data ?? [];
    return requests.map(mapDonorRequest);
  },

  async getById(id: string): Promise<DonorRequest | null> {
    try {
      const response = await api.get(`/donor-requests/${id}`);
      return mapDonorRequest(response.data.data);
    } catch {
      return null;
    }
  },

  async create(payload: CreateDonorRequestPayload) {
    const response = await api.post("/donor-requests", payload);
    return response.data;
  },

  // NEW — requirement #2: lets the center move a request forward once
  // it's been approved. Backend enforces the same transition rules as
  // the Admin page (terminal-state lock, PICKED_UP requires APPROVED,
  // CANCELLED requires a remark).
  async updateStatus(
    id: string,
    status: DonorRequestStatus,
    remarks?: string,
  ): Promise<DonorRequest> {
    const response = await api.patch(`/donor-requests/${id}/status`, {
      status,
      remarks,
    });
    return mapDonorRequest(response.data.data);
  },

  async getEligibleDonorsCount(requestId: string): Promise<number> {
    try {
      const response = await api.get(
        `/donor-requests/${requestId}/eligible-donors`,
      );
      const donors: any[] = response.data?.data ?? [];
      return donors.length;
    } catch {
      return 0;
    }
  },
};