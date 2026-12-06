// src/services/adminDonorRequestService.ts
import { api } from "@/lib/api";
import {
  REQUEST_STATUSES,
  mapHistoryEntry,
  type DonorRequestStatus,
  type RequestHistoryEntry,
} from "@/lib/donorRequestStatus";
import {
  type AffidavitLayout,
  DEFAULT_AFFIDAVIT_LAYOUT,
} from "@/lib/affidavitLayout";

export type { DonorRequestStatus };
export { REQUEST_STATUSES };

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

export type AssignedDonor = {
  id: string;
  displayCode: string;
  fullName: string;
  aadhaarNumber: string;
  status?: string;
};

export type EligibleDonor = AssignedDonor;

export type SubAgent = {
  id: string;
  displayCode: string;
  name: string;
  state?: string | null;
  city?: string | null;
  phoneNumber?: string | null;
};

export type CenterOwnerLocation = {
  state?: string | null;
  city?: string | null;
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
  center?: {
    id: string;
    centerName: string;
    displayCode: string;
    user?: CenterOwnerLocation | null;
  };
  donor?: AssignedDonor | null;
  // NEW — bank the request was approved under (null = Matrata)
  bank?: { id: string; name: string; displayCode?: string } | null;
  assignedSubAgents: SubAgent[];
  // NEW — requirement #3: full status-change timeline, oldest first.
  history: RequestHistoryEntry[];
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
    center: raw.center
      ? {
          id: raw.center.id,
          centerName: raw.center.centerName,
          displayCode: raw.center.displayCode,
          user: raw.center.user ?? null,
        }
      : undefined,
    donor: raw.donor ?? null,
    bank: raw.bank ?? null,
    assignedSubAgents: (raw.subAgentAssignments ?? []).map(
      (a: any) => a.subAgent,
    ),
    history: (raw.history ?? []).map(mapHistoryEntry),
  };
}

export type UnassignedFilterParams = {
  bloodGroup?: string;
  state?: string;
  city?: string;
};

// The bank the ADMIN applied in the top bar (persisted by
// SelectedBankContext; "MATRATA" is never stored).
function getAppliedBankId(): string | undefined {
  try {
    return localStorage.getItem("matrata-selected-bank") || undefined;
  } catch {
    return undefined;
  }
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

  async searchEligibleDonors(
    requestId: string,
    query: string,
  ): Promise<EligibleDonor[]> {
    const response = await api.get(
      `/donor-requests/${requestId}/eligible-donors`,
      { params: { query } },
    );
    return response.data?.data ?? [];
  },

  async updateStatus(
    id: string,
    status: DonorRequestStatus,
    donorId?: string,
    remarks?: string,
  ): Promise<DonorRequest> {
    const response = await api.patch(`/donor-requests/${id}/status`, {
      status,
      donorId,
      remarks,
      // NEW — approving while a bank is applied records "approved by" it.
      bankId: status === "APPROVED" ? getAppliedBankId() : undefined,
    });
    return mapDonorRequest(response.data.data);
  },

  async getUnassignedForSubAgent(
    filters: UnassignedFilterParams = {},
  ): Promise<DonorRequest[]> {
    const response = await api.get("/donor-requests/unassigned-subagent", {
      params: filters,
    });
    return (response.data?.data ?? []).map(mapDonorRequest);
  },

  async bulkAssignSubAgent(
    requestIds: string[],
    subAgentIds: string[],
  ): Promise<DonorRequest[]> {
    const response = await api.patch("/donor-requests/bulk-assign-subagent", {
      requestIds,
      subAgentIds,
    });
    return (response.data?.data ?? []).map(mapDonorRequest);
  },

  async listSubAgentsFiltered(
    state?: string,
    city?: string,
  ): Promise<SubAgent[]> {
    const response = await api.get("/donor-requests/sub-agents", {
      params: { state, city },
    });
    return response.data?.data ?? [];
  },
};

// ────────────────────────────────────────────────────────────────────────
// Document Requests
// ────────────────────────────────────────────────────────────────────────

export type DocumentRequestStatus =
  | "PENDING"
  | "PLATFORM_CHARGE_PAID"
  | "POLICY_CHARGE_PAID"
  | "POLICY_DOCUMENT_SUBMITTED"
  | "COMPLETED"
  | "CANCELLED";

export type PolicyDocumentStatus = "PENDING" | "APPROVED" | "REJECTED";

export type DonorMedicalDetails = {
  bloodGroup?: string | null;
  hivStatus?: string | null;
  hbsAgStatus?: string | null;
  hcvStatus?: string | null;
  vdrlStatus?: string | null;
  pulse?: number | null;
  bloodPressure?: string | null;
  temperature?: number | null;
  hemoglobin?: string | null;
  medicalHistory?: string | null;
  familyMedicalHistory?: string | null;
  childAbnormalityHistory?: string | null;
  bloodTransfusionHistory?: string | null;
  substanceAbuseHistory?: string | null;
  geneticAbnormalityHistory?: string | null;
  totalRBCCountDone?: boolean | null;
  totalWBCCountDone?: boolean | null;
  differentialWBCCountDone?: boolean | null;
  plateletCountDone?: boolean | null;
  peripheralSmearDone?: boolean | null;
  randomBloodSugarDone?: boolean | null;
  bloodUreaDone?: boolean | null;
  serumCreatinineDone?: boolean | null;
  sgptDone?: boolean | null;
  urineExaminationDone?: boolean | null;
  hemoglobinA2ThalassemiaDone?: boolean | null;
  stdTestDone?: boolean | null;
  otherSpecificTestsDone?: boolean | null;
  respiratorySystemDone?: boolean | null;
  cardiovascularSystemDone?: boolean | null;
  perAbdominalExaminationDone?: boolean | null;
  otherSystemExaminationDone?: boolean | null;
};

export type DonorDetails = {
  id: string;
  displayCode: string;
  fullName: string;
  aadhaarNumber: string;
  status: string;
  // Status of this donor's most recent DonorRequest (the center →
  // admin matching request, e.g. "PICKED_UP"). This is what gates the
  // Invoice button on the Bills & Invoices page — NOT the donor's own
  // `status` field above, which is a different lifecycle.
  requestStatus?: string | null;
  spouseName?: string | null;
  dateOfBirth?: string | null;
  maritalStatus?: string | null;
  religion?: string | null;
  qualification?: string | null;
  occupation?: string | null;
  monthlyIncome?: number | null;
  mobileNumber?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  photoUrl?: string | null;
  height?: string | null;
  weight?: string | null;
  bodyBuilt?: string | null;
  hairColour?: string | null;
  eyeColour?: string | null;
  skinTone?: string | null;
  numberOfChildren?: string | null;
  doctorName?: string | null;
  counsellorName?: string | null;
  clinicName?: string | null;
  clinicAddress?: string | null;
  clinicRegistrationNo?: string | null;
  consultationDate?: string | null;
  recruitmentDate?: string | null;
  supplyDate?: string | null;
  formFiledBy?: string | null;
  placeOfBirth?: string | null;
  spouseEducation?: string | null;
  spouseOccupation?: string | null;
  numberOfDeliveries?: number | null;
  numberOfAbortions?: number | null;
  menstrualHistory?: string | null;
  contraceptiveHistory?: string | null;
  recruiterName?: string | null;
  artClinicRegistrationNo?: string | null;
  receiptNumber?: string | null;
  medicalDetails?: DonorMedicalDetails | null;
};

export type DocumentRequest = {
  id: string;
  displayCode: string;
  centerId: string;
  donorId: string;
  status: DocumentRequestStatus;
  platformChargeAmount: string | number;
  policyChargeAmount: string | number;
  platformChargePaid: boolean;
  policyChargePaid: boolean;
  // NEW — matches center/requestDocumentService.ts's DocumentRequest.
  // True once the center chose "Use Credit Limit" for the platform
  // charge instead of paying directly via Cashfree. Kept in sync here
  // so this type stays structurally compatible with the center service's
  // DocumentRequest wherever both are used interchangeably (e.g. shared
  // components like DonorDocumentPreview).
  paidUsingCredit: boolean;
  createdAt: string;
  updatedAt: string;
  donor?: DonorDetails;
  center?: { id: string; centerName: string; displayCode: string };
  policySource?: "PLATFORM" | "SELF_UPLOADED" | null;
  policyDocumentUrl?: string | null;
  policyId?: string | null;
  policyDocumentStatus?: PolicyDocumentStatus | null;
  policyDocumentRemarks?: string | null;
  policyDocumentUploadedAt?: string | null;
};

function mapDocumentRequest(raw: any): DocumentRequest {
  return {
    id: raw.id,
    displayCode: raw.displayCode,
    centerId: raw.centerId,
    donorId: raw.donorId,
    status: raw.status,
    platformChargeAmount: raw.platformChargeAmount,
    policyChargeAmount: raw.policyChargeAmount,
    platformChargePaid: raw.platformChargePaid,
    policyChargePaid: raw.policyChargePaid,
    paidUsingCredit: raw.paidUsingCredit ?? false,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
    // Flatten donor.requests[0].status (backend returns the most
    // recent DonorRequest for this donor) into donor.requestStatus.
    donor: raw.donor
      ? {
          ...raw.donor,
          requestStatus: raw.donor.requests?.[0]?.status ?? null,
        }
      : raw.donor,
    center: raw.center,
    policySource: raw.policySource ?? null,
    policyDocumentUrl: raw.policyDocumentUrl ?? null,
    policyId: raw.policyId ?? null,
    policyDocumentStatus: raw.policyDocumentStatus ?? null,
    policyDocumentRemarks: raw.policyDocumentRemarks ?? null,
    policyDocumentUploadedAt: raw.policyDocumentUploadedAt ?? null,
  };
}

export type PaymentType = "PLATFORM" | "POLICY";
export type PaymentEntryStatus = "INITIATED" | "PAID" | "FAILED";

export type PaymentEntry = {
  id: string;
  type: PaymentType;
  amount: string | number;
  cfOrderId?: string | null;
  status: PaymentEntryStatus;
  createdAt: string;
  paidAt?: string | null;
};

export type DocumentRequestWithPayments = DocumentRequest & {
  payments: PaymentEntry[];
  center?: { id: string; displayCode: string; centerName: string };
};

function mapPaymentHistory(raw: any): DocumentRequestWithPayments {
  return {
    ...mapDocumentRequest(raw),
    center: raw.center,
    payments: (raw.payments ?? []).map((p: any) => ({
      id: p.id,
      type: p.type,
      amount: p.amount,
      cfOrderId: p.cfOrderId ?? null,
      status: p.status,
      createdAt: p.createdAt,
      paidAt: p.paidAt ?? null,
    })),
  };
}

export const documentRequestService = {
  getAll() {
    return api
      .get(`/request-documents`)
      .then((r) => (r.data.data as any[]).map(mapDocumentRequest));
  },

  async getById(id: string): Promise<DocumentRequest | null> {
    try {
      const response = await api.get(`/request-documents/${id}`);
      return mapDocumentRequest(response.data.data);
    } catch {
      return null;
    }
  },

  async reviewPolicyDocument(
    id: string,
    status: "APPROVED" | "REJECTED",
    policyId: string,
    remarks?: string,
  ): Promise<DocumentRequest> {
    const response = await api.patch(
      `/request-documents/${id}/policy-document/review`,
      { status, policyId, remarks },
    );
    return mapDocumentRequest(response.data.data);
  },

  async downloadPdf(id: string, donorName: string): Promise<void> {
    const response = await api.get(`/request-documents/${id}/download`, {
      responseType: "blob",
    });
    const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = blobUrl;
    const safeFileName = donorName.trim().replace(/[^a-zA-Z0-9]+/g, "_");
    link.download = `${safeFileName}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  },

  /** Triggers a browser download of the donor's affidavit PDF — a
   * separate document from the main donor PDF above. `layout` controls
   * where the text starts on the first page ("full" by default); see
   * src/lib/affidavitLayout.ts for what each option means. */
  async downloadAffidavitOnlyPdf(
    id: string,
    donorName: string,
    layout: AffidavitLayout = DEFAULT_AFFIDAVIT_LAYOUT,
  ): Promise<void> {
    const response = await api.get(
      `/request-documents/${id}/download/affidavit`,
      { params: { layout }, responseType: "blob" },
    );
    const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = blobUrl;
    const safeFileName = donorName.trim().replace(/[^a-zA-Z0-9]+/g, "_");
    const layoutSuffix =
      layout === "full" ? "" : layout === "half" ? "_Half" : "_40Percent";
    link.download = `${safeFileName}_Affidavit${layoutSuffix}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  },

  /** Triggers a browser download of the donor's undertaking PDF. Same
   * `layout` choices (Full / Half / 40 percent) as the affidavit. */
  async downloadUndertakingPdf(
    id: string,
    donorName: string,
    layout: AffidavitLayout = DEFAULT_AFFIDAVIT_LAYOUT,
  ): Promise<void> {
    const response = await api.get(
      `/request-documents/${id}/download/undertaking`,
      { params: { layout }, responseType: "blob" },
    );
    const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = blobUrl;
    const safeFileName = donorName.trim().replace(/[^a-zA-Z0-9]+/g, "_");
    const layoutSuffix =
      layout === "full" ? "" : layout === "half" ? "_Half" : "_40Percent";
    link.download = `${safeFileName}_Undertaking${layoutSuffix}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  },

  /** What the Affidavit tab's Download button calls: downloads the
   * affidavit AND the undertaking as two separate files, both using the
   * same Full / Half / 40 percent `layout`. A short delay between the two
   * `link.click()` calls keeps some browsers from silently blocking the
   * second automatic download. */
  async downloadAffidavitPdf(
    id: string,
    donorName: string,
    layout: AffidavitLayout = DEFAULT_AFFIDAVIT_LAYOUT,
  ): Promise<void> {
    await documentRequestService.downloadAffidavitOnlyPdf(id, donorName, layout);
    await new Promise((resolve) => setTimeout(resolve, 400));
    await documentRequestService.downloadUndertakingPdf(id, donorName, layout);
  },

  /** Downloads BOTH the main donor PDF and the affidavit PDF as two
   * separate files from a single click. A short delay between the two
   * `link.click()` calls keeps some browsers from silently blocking the
   * second automatic download. */
  async downloadBoth(id: string, donorName: string): Promise<void> {
    await documentRequestService.downloadPdf(id, donorName);
    await new Promise((resolve) => setTimeout(resolve, 400));
    await documentRequestService.downloadAffidavitPdf(id, donorName);
  },

  async getPaymentHistory(id: string): Promise<DocumentRequestWithPayments> {
    const response = await api.get(`/request-documents/${id}/payments`);
    return mapPaymentHistory(response.data.data);
  },
};