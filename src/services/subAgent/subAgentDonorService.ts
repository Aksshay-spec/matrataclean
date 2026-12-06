// frontend/src/services/subAgent/subAgentDonorService.ts
import { api } from "@/lib/api";
import { donorRequestService } from "@/services/adminDonorRequestService";

export type SubAgentDonor = {
  id: string;
  displayCode: string;
  fullName: string;
  aadhaarNumber: string;
  mobileNumber?: string | null;
  requestId: string;
  centerId?: string | null;
  bloodGroup?: string | null;
  createdAt: string;
  request?: {
    id: string;
    displayCode: string;
    status: string;
    bloodGroup?: string | null;
  } | null;
  center?: { id: string; centerName: string; displayCode: string } | null;
  subAgent?: { id: string; name: string; displayCode: string } | null;
};

export function mapSubAgentDonor(raw: any): SubAgentDonor {
  return {
    id: raw.id,
    displayCode: raw.displayCode,
    fullName: raw.fullName,
    aadhaarNumber: raw.aadhaarNumber,
    mobileNumber: raw.mobileNumber ?? null,
    requestId: raw.requestId,
    centerId: raw.centerId ?? null,
    bloodGroup: raw.bloodGroup ?? null,
    createdAt: raw.createdAt,
    request: raw.request ?? null,
    center: raw.center ?? null,
    subAgent: raw.subAgent ?? null,
  };
}

export const subAgentDonorService = {
  /**
   * `requestId` is required — every SubAgentDonor is tied to the request
   * it was added for. No Aadhaar-existence check happens for this flow.
   */
  async create(data: {
    aadhaar: string;
    name: string;
    mobileNumber?: string;
    requestId: string;
  }): Promise<SubAgentDonor> {
    const response = await api.post("/subagent-donors", {
      fullName: data.name,
      aadhaarNumber: data.aadhaar,
      mobileNumber: data.mobileNumber || undefined,
      requestId: data.requestId,
    });
    return mapSubAgentDonor(response.data.data);
  },

  /** Sub-agent's own view — donors THEY personally added. */
  async list(): Promise<SubAgentDonor[]> {
    const response = await api.get("/subagent-donors/mine");
    const rows: any[] = response.data?.data ?? [];
    return rows.map(mapSubAgentDonor);
  },
};

// ── Request ↔ donor-count helpers (moved here from the old donor-table
// based service, now backed by the SubAgentDonor table) ──────────────────
export const subAgentDonorCountService = {
  /**
   * Groups this sub-agent's SubAgentDonor rows by requestId. A request
   * with zero donors added simply won't have a key here — callers
   * should default missing keys to 0.
   */
  async getCountsByRequest(): Promise<Record<string, number>> {
    const donors = await subAgentDonorService.list();
    const counts: Record<string, number> = {};
    for (const donor of donors) {
      counts[donor.requestId] = (counts[donor.requestId] ?? 0) + 1;
    }
    return counts;
  },

  async getZeroDonorRequestCount(): Promise<number> {
    const [requests, counts] = await Promise.all([
      donorRequestService.list(),
      this.getCountsByRequest(),
    ]);
    return requests.filter((r) => !counts[r.id]).length;
  },
};
