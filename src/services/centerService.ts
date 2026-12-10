// src/services/centerService.ts
import axios from "axios";
import { api } from "@/lib/api";
import type {
  BusinessRule,
  Center,
  CenterStatus,
  CreateCenterInput,
  UpdateCenterInput,
} from "@/types/center";

// The types live in "@/types/center"; they are re-exported here so existing
// imports from this file (the donor forms, CenterComboboxField …) keep working.
export type {
  BusinessRule,
  Center,
  CenterStatus,
  CreateCenterInput,
  UpdateCenterInput,
} from "@/types/center";

/** A business rule as the API sends it. Database decimals arrive as strings. */
type BusinessRuleRecord = {
  id?: string;
  creditLimit?: string | number | null;
  tcs?: string | number | null;
  costPerDonor?: string | number | null;
  costPerDonorDocument?: string | number | null;
  agreedPriceIncludesPolicy?: boolean | null;
};

/** A center as the API sends it (optional fields may be missing / null). */
type CenterRecord = {
  id: string;
  displayCode: string;
  centerName: string;
  doctorName?: string | null;
  counsellorName?: string | null;
  contactPerson?: string | null;
  mobileNumber?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  status: CenterStatus;
  businessRule?: BusinessRuleRecord | null;
  createdAt?: string;
  updatedAt?: string;
};

/** "5000.00" -> 5000, null / undefined -> null. */
function toNumberOrNull(value: string | number | null | undefined): number | null {
  return value === null || value === undefined ? null : Number(value);
}

function mapBusinessRule(record: BusinessRuleRecord): BusinessRule {
  return {
    id: record.id,
    creditLimit: toNumberOrNull(record.creditLimit),
    tcs: toNumberOrNull(record.tcs),
    costPerDonor: toNumberOrNull(record.costPerDonor),
    costPerDonorDocument: toNumberOrNull(record.costPerDonorDocument),
    agreedPriceIncludesPolicy: record.agreedPriceIncludesPolicy ?? null,
  };
}

function mapCenter(record: CenterRecord): Center {
  return {
    id: record.id,
    displayCode: record.displayCode,
    centerName: record.centerName,
    doctorName: record.doctorName ?? null,
    counsellorName: record.counsellorName ?? null,
    contactPerson: record.contactPerson ?? null,
    mobileNumber: record.mobileNumber ?? null,
    email: record.email ?? null,
    address: record.address ?? null,
    city: record.city ?? null,
    state: record.state ?? null,
    status: record.status,
    businessRule: record.businessRule
      ? mapBusinessRule(record.businessRule)
      : null,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export const centerService = {
  /**
   * Admin gets every center with its business rule. Agents and Centers get a
   * trimmed list (name, doctor, counsellor, address, city, state) — enough for
   * the center dropdown in the donor forms.
   */
  async list(): Promise<Center[]> {
    const response = await api.get("/centers");
    const records: CenterRecord[] = response.data?.data ?? [];
    return records.map(mapCenter);
  },

  /** Returns null only when the center does not exist; other errors are thrown. */
  async findById(id: string): Promise<Center | null> {
    try {
      const response = await api.get(`/centers/${id}`);
      return response.data?.data ? mapCenter(response.data.data) : null;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        return null;
      }
      throw error;
    }
  },

  async create(input: CreateCenterInput): Promise<Center> {
    const response = await api.post("/centers", input);
    return mapCenter(response.data.data);
  },

  async update(id: string, input: UpdateCenterInput): Promise<Center> {
    const response = await api.put(`/centers/${id}`, input);
    return mapCenter(response.data.data);
  },

  /** Status-only update, used by the dropdown on the Centers list. */
  async updateStatus(id: string, status: CenterStatus): Promise<Center> {
    return this.update(id, { status });
  },

  async approve(id: string): Promise<Center> {
    const response = await api.patch(`/centers/${id}/approve`);
    return mapCenter(response.data.data);
  },

  async reject(id: string): Promise<Center> {
    const response = await api.patch(`/centers/${id}/reject`);
    return mapCenter(response.data.data);
  },

  /** Fails (409) when the center already has donor requests or documents. */
  async delete(id: string): Promise<void> {
    await api.delete(`/centers/${id}`);
  },
};