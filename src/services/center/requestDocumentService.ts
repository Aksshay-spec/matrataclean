// frontend/src/services/center/requestDocumentService.ts
import { api } from "@/lib/api";
import {
  type AffidavitLayout,
  DEFAULT_AFFIDAVIT_LAYOUT,
} from "@/lib/affidavitLayout";

export type DocumentRequestStatus =
  | "PENDING"
  | "PLATFORM_CHARGE_PAID"
  | "POLICY_CHARGE_PAID"
  | "POLICY_DOCUMENT_SUBMITTED"
  | "POLICY_PROPOSAL_CREATED"
  | "COMPLETED"
  | "CANCELLED";

export type VerifiedDonor = {
  id: string;
  displayCode: string;
  fullName: string;
  aadhaarNumber: string;
  status: string;
};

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

export type DonorDetails = VerifiedDonor & {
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

  // NEW — status of this donor's most recent DonorRequest (the
  // center -> admin matching request lifecycle, e.g. "PICKED_UP").
  // This is what gates the Invoice button on the Bills & Invoices
  // page — NOT the donor's own `status` field above, which is a
  // completely different lifecycle (DonorStatus).
  requestStatus?: string | null;

  medicalDetails?: DonorMedicalDetails | null;
};

export type DocumentRequest = {
  id: string;
  displayCode: string;
  centerId: string;
  donorId: string;
  status: DocumentRequestStatus;

  platformChargeAmount: string | number;
  platformChargePaid: boolean;

  policyChargeAmount: string | number;
  policyChargePaid: boolean;

  // NEW — true once the center chose "Use Credit Limit" on
  // DocumentPlatformChargeGate.tsx instead of paying directly.
  // Platform charge stays unpaid/deferred; this only flags the choice.
  paidUsingCredit: boolean;

  createdAt: string;
  updatedAt: string;

  donor?: DonorDetails;

  policySource?: "PLATFORM" | "SELF_UPLOADED" | null;
  policyDocumentUrl?: string | null;
  policyDocumentStatus?: "PENDING" | "APPROVED" | "REJECTED" | null;
  policyDocumentRemarks?: string | null;
  policyDocumentUploadedAt?: string | null;

  // SafeTree fields
  safetreeInsuredPersonId?: string | null;
  healthPaymentLink?: string | null;
  lifePaymentLink?: string | null;
  safetreeLastError?: string | null;

  healthPolicyStatus?: string | null;
  healthPolicyNo?: string | null;
  healthPolicyPdfUrl?: string | null;

  lifePolicyStatus?: string | null;
  lifePolicyNo?: string | null;
  lifePolicyPdfUrl?: string | null;

  // NEW — the center's own uploaded document (separate from the policy
  // document above). Powers /center/document-uploads.
  centerDocumentUrl?: string | null;
  centerDocumentName?: string | null;
  centerDocumentUploadedAt?: string | null;
};

export type IssuePolicyNomineeInput = {
  nomineeName: string;
  nomineeRelation: string;
  nomineeDob: string; // "YYYY-MM-DD"
  nomineeGender: "Male" | "Female" | "Other";
  pinCode: string;
  centreCode?: string;
};

type InitiatePaymentResult = {
  paymentSessionId: string;
  cfOrderId: string;
};

// FIXED — this used to do `donor: raw.donor` verbatim, which meant
// `donor.requestStatus` was always undefined on this (Center) service,
// even though the backend already sends back `donor.requests[0].status`.
// That's why `isRequestPickedUp()` in CenterBillsAndInvoices.tsx never
// unlocked the Invoice button after Admin marked a request PICKED_UP —
// the Admin-side service (adminDonorRequestService.ts) already did this
// mapping correctly, this one didn't.
function mapDocumentRequest(raw: any): DocumentRequest {
  return {
    id: raw.id,
    displayCode: raw.displayCode,
    centerId: raw.centerId,
    donorId: raw.donorId,
    status: raw.status,

    platformChargeAmount: raw.platformChargeAmount ?? 0,
    platformChargePaid: raw.platformChargePaid ?? false,

    policyChargeAmount: raw.policyChargeAmount ?? 0,
    policyChargePaid: raw.policyChargePaid ?? false,

    paidUsingCredit: raw.paidUsingCredit ?? false,

    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,

    donor: raw.donor
      ? {
          ...raw.donor,
          requestStatus: raw.donor.requests?.[0]?.status ?? null,
        }
      : raw.donor,

    policySource: raw.policySource ?? null,
    policyDocumentUrl: raw.policyDocumentUrl ?? null,
    policyDocumentStatus: raw.policyDocumentStatus ?? null,
    policyDocumentRemarks: raw.policyDocumentRemarks ?? null,
    policyDocumentUploadedAt: raw.policyDocumentUploadedAt ?? null,

    safetreeInsuredPersonId: raw.safetreeInsuredPersonId ?? null,
    healthPaymentLink: raw.healthPaymentLink ?? null,
    lifePaymentLink: raw.lifePaymentLink ?? null,
    safetreeLastError: raw.safetreeLastError ?? null,

    healthPolicyStatus: raw.healthPolicyStatus ?? null,
    healthPolicyNo: raw.healthPolicyNo ?? null,
    healthPolicyPdfUrl: raw.healthPolicyPdfUrl ?? null,

    lifePolicyStatus: raw.lifePolicyStatus ?? null,
    lifePolicyNo: raw.lifePolicyNo ?? null,
    lifePolicyPdfUrl: raw.lifePolicyPdfUrl ?? null,

    centerDocumentUrl: raw.centerDocumentUrl ?? null,
    centerDocumentName: raw.centerDocumentName ?? null,
    centerDocumentUploadedAt: raw.centerDocumentUploadedAt ?? null,
  };
}

// ────────────────────────────────────────────────────────────────────────
// Payments & Bills — full transaction history for one document request
// ────────────────────────────────────────────────────────────────────────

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

export const requestDocumentService = {
  /** Returns the donor if a match is found for this Aadhaar number, else null. */
  async verifyDonorAadhaar(
    aadhaarNumber: string,
  ): Promise<VerifiedDonor | null> {
    try {
      const response = await api.post("/request-documents/verify-donor", {
        aadhaarNumber,
      });
      return response.data.data as VerifiedDonor;
    } catch {
      return null;
    }
  },

  async create(donorId: string): Promise<DocumentRequest> {
    const response = await api.post("/request-documents", { donorId });
    return mapDocumentRequest(response.data.data);
  },

  async initiatePlatformCharge(
    id: string,
    returnUrl?: string,
  ): Promise<InitiatePaymentResult> {
    const response = await api.post(
      `/request-documents/${id}/platform-charge/initiate`,
      returnUrl ? { returnUrl } : undefined,
    );
    return response.data.data as InitiatePaymentResult;
  },

  async confirmPlatformCharge(id: string): Promise<DocumentRequest> {
    const response = await api.post(
      `/request-documents/${id}/platform-charge/verify`,
    );
    return mapDocumentRequest(response.data.data);
  },

  // NEW — "Use Credit Limit" option on DocumentPlatformChargeGate.tsx.
  // Defers the platform charge instead of collecting it via Cashfree.
  async useCreditForPlatformCharge(id: string): Promise<DocumentRequest> {
    const response = await api.post(
      `/request-documents/${id}/platform-charge/use-credit`,
    );
    return mapDocumentRequest(response.data.data);
  },

  async issuePolicy(
    id: string,
    nominee: IssuePolicyNomineeInput,
  ): Promise<DocumentRequest> {
    const response = await api.post(
      `/request-documents/${id}/policy/issue`,
      nominee,
    );
    return mapDocumentRequest(response.data.data);
  },

  async refreshPolicyStatus(id: string): Promise<DocumentRequest> {
    const response = await api.post(
      `/request-documents/${id}/policy/refresh-status`,
    );
    return mapDocumentRequest(response.data.data);
  },

  async complete(id: string): Promise<DocumentRequest> {
    const response = await api.patch(`/request-documents/${id}/complete`);
    return mapDocumentRequest(response.data.data);
  },

  async getById(id: string): Promise<DocumentRequest | null> {
    try {
      const response = await api.get(`/request-documents/${id}`);
      return mapDocumentRequest(response.data.data);
    } catch {
      return null;
    }
  },

  /** Triggers a browser download of the donor PDF, named after the donor. */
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
    await requestDocumentService.downloadAffidavitOnlyPdf(id, donorName, layout);
    await new Promise((resolve) => setTimeout(resolve, 400));
    await requestDocumentService.downloadUndertakingPdf(id, donorName, layout);
  },

  /** Downloads BOTH the main donor PDF and the affidavit PDF as two
   * separate files from a single click. A short delay between the two
   * `link.click()` calls keeps some browsers from silently blocking the
   * second automatic download. */
  async downloadBoth(id: string, donorName: string): Promise<void> {
    await requestDocumentService.downloadPdf(id, donorName);
    await new Promise((resolve) => setTimeout(resolve, 400));
    await requestDocumentService.downloadAffidavitPdf(id, donorName);
  },

  choosePolicySource(id: string, policySource: "PLATFORM" | "SELF_UPLOADED") {
    return api
      .post(`/request-documents/${id}/policy-source`, { policySource })
      .then((r) => mapDocumentRequest(r.data.data));
  },

  uploadPolicyDocument(id: string, file: File) {
    const formData = new FormData();
    formData.append("policyDocument", file);
    return api
      .post(`/request-documents/${id}/policy-document`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => mapDocumentRequest(r.data.data));
  },

  getAll() {
    return api
      .get(`/request-documents`)
      .then((r) => (r.data.data as any[]).map(mapDocumentRequest));
  },

  // ─── Center-uploaded document — NEW ──────────────────────────────────
  // Re-uploading replaces the file that's already stored (see the
  // backend's uploadCenterDocument), so this never grows unbounded.
  uploadCenterDocument(id: string, file: File): Promise<DocumentRequest> {
    const formData = new FormData();
    formData.append("centerDocument", file);
    return api
      .post(`/request-documents/${id}/center-document`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      })
      .then((r) => mapDocumentRequest(r.data.data));
  },

  /** Triggers a browser download of the center's uploaded document,
   * named after the file originally uploaded. */
  async downloadCenterDocument(id: string, fallbackName: string): Promise<void> {
    const response = await api.get(
      `/request-documents/${id}/center-document/download`,
      { responseType: "blob" },
    );
    const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = fallbackName || `document-${id}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(blobUrl);
  },

  async getPaymentHistory(id: string): Promise<DocumentRequestWithPayments> {
    const response = await api.get(`/request-documents/${id}/payments`);
    return mapPaymentHistory(response.data.data);
  },
};