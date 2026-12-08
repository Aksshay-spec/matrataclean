// src/services/bankService.ts
import type { AxiosRequestConfig } from "axios";
import { api } from "@/lib/api";
import type {
  Bank,
  BankFiles,
  BankInput,
  DashboardStats,
  DonorAssignment,
} from "@/types/bank";

// The types live in "@/types/bank"; they are re-exported here so existing
// imports from this file keep working.
export type {
  Bank,
  BankFiles,
  BankInput,
  DashboardStats,
  DonorAssignment,
} from "@/types/bank";

/** Special bank id meaning "Matrata's own data" (the admin's default view). */
export const MATRATA_ID = "MATRATA";

/** A bank exactly as the API sends it (optional fields may be missing / null). */
type BankRecord = {
  id: string;
  displayCode: string;
  name: string;
  email?: string | null;
  phoneNumber?: string | null;
  address?: string | null;
  state?: string | null;
  city?: string | null;
  signatureUrl?: string | null;
  stampUrl?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

function mapBank(record: BankRecord): Bank {
  return {
    id: record.id,
    displayCode: record.displayCode,
    name: record.name,
    email: record.email ?? null,
    phoneNumber: record.phoneNumber ?? null,
    address: record.address ?? null,
    state: record.state ?? null,
    city: record.city ?? null,
    signatureUrl: record.signatureUrl ?? null,
    stampUrl: record.stampUrl ?? null,
    role: "BANK",
    isActive: record.isActive,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

type BankRequest = {
  body: Partial<BankInput> | FormData;
  config?: AxiosRequestConfig;
};

/** Sends JSON when there are no images, multipart/form-data when there are. */
function buildRequest(data: Partial<BankInput>, files?: BankFiles): BankRequest {
  // Blank optional fields are left out instead of being sent as "".
  const clean = {
    ...data,
    email: data.email || undefined,
    phoneNumber: data.phoneNumber || undefined,
  };

  if (!files?.signature && !files?.stamp) {
    return { body: clean };
  }

  const form = new FormData();
  Object.entries(clean).forEach(([key, value]) => {
    if (value !== undefined && value !== null) form.append(key, String(value));
  });
  if (files.signature) form.append("signature", files.signature);
  if (files.stamp) form.append("stamp", files.stamp);

  // The header is needed because the shared `api` client defaults to JSON,
  // and axios would otherwise turn this FormData into a JSON string.
  return {
    body: form,
    config: { headers: { "Content-Type": "multipart/form-data" } },
  };
}

export const bankService = {
  async list(): Promise<Bank[]> {
    const response = await api.get("/banks");
    const records: BankRecord[] = response.data?.data ?? [];
    return records.map(mapBank);
  },

  async getById(id: string): Promise<Bank | null> {
    const response = await api.get(`/banks/${id}`);
    return response.data?.data ? mapBank(response.data.data) : null;
  },

  /** `excludeId` lets the edit form ignore the bank being edited. */
  async checkContactExists(options: {
    email?: string;
    phoneNumber?: string;
    excludeId?: string;
  }): Promise<boolean> {
    const response = await api.get("/banks/check-contact", {
      params: {
        email: options.email || undefined,
        phoneNumber: options.phoneNumber || undefined,
        excludeId: options.excludeId || undefined,
      },
    });
    return Boolean(response.data?.data?.exists);
  },

  async create(data: BankInput, files?: BankFiles): Promise<Bank> {
    const { body, config } = buildRequest(data, files);
    const response = await api.post("/banks", body, config);
    return mapBank(response.data.data);
  },

  async update(
    id: string,
    data: Partial<BankInput>,
    files?: BankFiles,
  ): Promise<Bank> {
    const { body, config } = buildRequest(data, files);
    const response = await api.put(`/banks/${id}`, body, config);
    return mapBank(response.data.data);
  },

  async updateStatus(id: string, isActive: boolean): Promise<Bank> {
    const response = await api.put(`/banks/${id}`, { isActive });
    return mapBank(response.data.data);
  },

  /** `bankId`: "MATRATA" for the admin's own data, or a bank's id. */
  async dashboardStats(bankId: string): Promise<DashboardStats> {
    const response = await api.get("/banks/dashboard-stats", {
      params: { bankId },
    });
    const data = response.data?.data ?? {};
    return {
      total: Number(data.total ?? 0),
      pending: Number(data.pending ?? 0),
      approved: Number(data.approved ?? 0),
      assigned: Number(data.assigned ?? 0),
    };
  },

  async listDonorAssignments(): Promise<DonorAssignment[]> {
    const response = await api.get("/banks/donor-assignments");
    return (response.data?.data ?? []) as DonorAssignment[];
  },

  /** `bankId` null (or "MATRATA") moves the donors back to Matrata. */
  async assignDonors(
    bankId: string | null,
    donorIds: string[],
  ): Promise<{ updated: number }> {
    const response = await api.put("/banks/assign-donors", {
      bankId,
      donorIds,
    });
    return response.data?.data ?? { updated: 0 };
  },

  async remove(id: string): Promise<void> {
    await api.delete(`/banks/${id}`);
  },
};