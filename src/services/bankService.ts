// src/services/bankService.ts
import { api } from "@/lib/api";

export type Bank = {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  address: string | null;
  state: string | null;
  city: string | null;
  // NEW — uploaded on the Add / Edit Bank form
  signatureUrl: string | null;
  stampUrl: string | null;
  role: "BANK";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BankInput = {
  name: string;
  email?: string;
  phoneNumber?: string;
  address: string;
  state: string;
  city: string;
};

// NEW — optional images sent with the bank form.
export type BankFiles = {
  signature?: File | null;
  stamp?: File | null;
};

export const MATRATA_ID = "MATRATA";

export type DashboardStats = {
  total: number;
  pending: number;
  approved: number;
  assigned: number;
};

export type DonorAssignment = {
  id: string;
  displayCode: string;
  fullName: string;
  status: string;
  mobileNumber: string | null;
  city: string | null;
  state: string | null;
  // null = belongs to Matrata
  bankId: string | null;
};

function mapBank(user: any): Bank {
  return {
    id: user.id,
    displayCode: user.displayCode,
    name: user.name,
    email: user.email ?? null,
    phoneNumber: user.phoneNumber ?? null,
    address: user.address ?? null,
    state: user.state ?? null,
    city: user.city ?? null,
    signatureUrl: user.signatureUrl ?? null,
    stampUrl: user.stampUrl ?? null,
    role: "BANK",
    isActive: user.isActive,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

// Sends JSON when there are no images, multipart/form-data when there are.
function buildBody(data: Partial<BankInput>, files?: BankFiles) {
  const clean = {
    ...data,
    email: data.email || undefined,
    phoneNumber: data.phoneNumber || undefined,
  };

  if (!files?.signature && !files?.stamp) {
    return { body: clean as any, config: undefined };
  }

  const form = new FormData();
  Object.entries(clean).forEach(([key, value]) => {
    if (value !== undefined && value !== null) form.append(key, String(value));
  });
  if (files.signature) form.append("signature", files.signature);
  if (files.stamp) form.append("stamp", files.stamp);

  return {
    body: form as any,
    config: { headers: { "Content-Type": "multipart/form-data" } },
  };
}

export const bankService = {
  async list(): Promise<Bank[]> {
    const response = await api.get("/banks");
    const banks: any[] = response.data?.data ?? [];
    return banks.map(mapBank);
  },

  async getById(id: string): Promise<Bank | null> {
    const response = await api.get(`/banks/${id}`);
    return response.data?.data ? mapBank(response.data.data) : null;
  },

  // excludeId lets the edit form ignore the bank being edited.
  async checkContactExists(opts: {
    email?: string;
    phoneNumber?: string;
    excludeId?: string;
  }): Promise<boolean> {
    const response = await api.get("/banks/check-contact", {
      params: {
        email: opts.email || undefined,
        phoneNumber: opts.phoneNumber || undefined,
        excludeId: opts.excludeId || undefined,
      },
    });
    return Boolean(response.data?.data?.exists);
  },

  async create(data: BankInput, files?: BankFiles): Promise<Bank> {
    const { body, config } = buildBody(data, files);
    const response = await api.post("/banks", body, config);
    return mapBank(response.data.data);
  },

  async update(
    id: string,
    data: Partial<BankInput>,
    files?: BankFiles,
  ): Promise<Bank> {
    const { body, config } = buildBody(data, files);
    const response = await api.put(`/banks/${id}`, body, config);
    return mapBank(response.data.data);
  },

  async updateStatus(id: string, isActive: boolean): Promise<Bank> {
    const response = await api.put(`/banks/${id}`, { isActive });
    return mapBank(response.data.data);
  },

  // bankId: "MATRATA" for the admin's own data, or a bank's id.
  async dashboardStats(bankId: string): Promise<DashboardStats> {
    const response = await api.get("/banks/dashboard-stats", {
      params: { bankId },
    });
    const d = response.data?.data ?? {};
    return {
      total: Number(d.total ?? 0),
      pending: Number(d.pending ?? 0),
      approved: Number(d.approved ?? 0),
      assigned: Number(d.assigned ?? 0),
    };
  },

  async listDonorAssignments(): Promise<DonorAssignment[]> {
    const response = await api.get("/banks/donor-assignments");
    return (response.data?.data ?? []) as DonorAssignment[];
  },

  // bankId null (or "MATRATA") moves the donors back to Matrata.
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