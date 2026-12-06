// frontend/src/services/centerService.ts
import { api } from "@/lib/api";

export type BusinessRule = {
  id?: string;
  creditLimit?: number | null;
  tcs?: number | null;
  costPerDonor?: number | null;
  costPerDonorDocument?: number | null;
  agreedPriceIncludesPolicy?: boolean | null;
};

export type Center = {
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
  status: string;
  businessRule?: BusinessRule | null;
  createdAt?: string;
  updatedAt?: string;
};

function mapCenter(raw: any): Center {
  return {
    id: raw.id,
    displayCode: raw.displayCode,
    centerName: raw.centerName,
    doctorName: raw.doctorName ?? null,
    counsellorName: raw.counsellorName ?? null,
    contactPerson: raw.contactPerson ?? null,
    mobileNumber: raw.mobileNumber ?? null,
    email: raw.email ?? null,
    address: raw.address ?? null,
    city: raw.city ?? null,
    state: raw.state ?? null,
    status: raw.status,
    businessRule: raw.businessRule ?? null,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export const centerService = {
  async list(): Promise<Center[]> {
    const response = await api.get("/centers");
    const centers: any[] = response.data?.data ?? [];
    return centers.map(mapCenter);
  },

  async search(opts: { name?: string }): Promise<Center[]> {
    const response = await api.get("/centers", {
      params: { name: opts.name || undefined, page: 1, limit: 1000 },
    });
    const centers: any[] = response.data?.data ?? [];
    return centers.map(mapCenter);
  },

  async findById(id: string): Promise<Center | null> {
    try {
      const response = await api.get(`/centers/${id}`);
      const center = response.data?.data ?? response.data;
      return center ? mapCenter(center) : null;
    } catch {
      return null;
    }
  },

  async create(data: {
    centerName: string;
    password: string;
    doctorName?: string;
    counsellorName?: string;
    contactPerson?: string;
    mobileNumber?: string;
    email?: string;
    address?: string;
    city?: string;
    state?: string;
    businessRule?: {
      creditLimit?: number;
      tcs?: number;
      costPerDonor?: number;
      costPerDonorDocument?: number;
      agreedPriceIncludesPolicy?: boolean;
    };
  }): Promise<Center> {
    const response = await api.post("/centers", data);
    return mapCenter(response.data?.data ?? response.data);
  },

  async update(
    id: string,
    data: Partial<{
      centerName: string;
      password: string;
      doctorName: string;
      counsellorName: string;
      contactPerson: string;
      mobileNumber: string;
      email: string;
      address: string;
      city: string;
      state: string;
      status: string;
      businessRule: {
        creditLimit?: number;
        tcs?: number;
        costPerDonor?: number;
        costPerDonorDocument?: number;
        agreedPriceIncludesPolicy?: boolean;
      };
    }>,
  ): Promise<Center> {
    const response = await api.put(`/centers/${id}`, data);
    return mapCenter(response.data?.data ?? response.data);
  },

  // NEW: status-only update used by the dropdown in Centers.tsx
  async updateStatus(id: string, status: string): Promise<Center> {
    const response = await api.put(`/centers/${id}`, { status });
    return mapCenter(response.data?.data ?? response.data);
  },

  async approve(id: string): Promise<Center> {
    const response = await api.patch(`/centers/${id}/approve`);
    return mapCenter(response.data?.data ?? response.data);
  },

  async reject(id: string): Promise<Center> {
    const response = await api.patch(`/centers/${id}/reject`);
    return mapCenter(response.data?.data ?? response.data);
  },

  async delete(id: string): Promise<void> {
    await api.delete(`/centers/${id}`);
  },

  async stats() {
    const centers = await this.list();
    return {
      total: centers.length,
      active: centers.filter((c) => c.status === "ACTIVE").length,
      pending: centers.filter((c) => c.status === "PENDING").length,
      inactive: centers.filter((c) => c.status === "INACTIVE").length,
      suspended: centers.filter((c) => c.status === "SUSPENDED").length,
    };
  },
};
