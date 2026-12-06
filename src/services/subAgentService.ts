// frontend/src/services/subAgentService.ts
import { api } from "@/lib/api";

export type SubAgent = {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  address: string | null;
  state: string | null;
  city: string | null;
  role: "SUB_AGENT";
  isActive: boolean;
  mustResetPassword: boolean;
  commissionPerDonor: number | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function mapSubAgent(user: any): SubAgent {
  return {
    id: user.id,
    displayCode: user.displayCode,
    name: user.name,
    email: user.email ?? null,
    phoneNumber: user.phoneNumber ?? null,
    address: user.address ?? null,
    state: user.state ?? null,
    city: user.city ?? null,
    role: user.role,
    isActive: user.isActive,
    mustResetPassword: user.mustResetPassword,
    commissionPerDonor:
      user.commissionPerDonor !== undefined && user.commissionPerDonor !== null
        ? Number(user.commissionPerDonor)
        : null,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export const subAgentService = {
  async list(): Promise<SubAgent[]> {
    const response = await api.get("/sub-agents");
    const subAgents: any[] = response.data?.data ?? [];
    return subAgents.map(mapSubAgent);
  },

  async getById(id: string): Promise<SubAgent | null> {
    const response = await api.get(`/sub-agents/${id}`);
    return response.data?.data ? mapSubAgent(response.data.data) : null;
  },

  // Existence-only check, safe for any role. Pass whichever of
  // email/phoneNumber you have; omit the other.
  async checkContactExists(opts: {
    email?: string;
    phoneNumber?: string;
  }): Promise<boolean> {
    const response = await api.get("/sub-agents/check-contact", {
      params: {
        email: opts.email || undefined,
        phoneNumber: opts.phoneNumber || undefined,
      },
    });
    return Boolean(response.data?.data?.exists);
  },

  async create(data: {
    name: string;
    email?: string;
    phoneNumber?: string;
    address: string;
    state: string;
    city: string;
    password: string;
    commissionPerDonor: number;
  }): Promise<SubAgent> {
    const payload = {
      name: data.name,
      email: data.email || undefined,
      phoneNumber: data.phoneNumber || undefined,
      address: data.address,
      state: data.state,
      city: data.city,
      password: data.password,
      commissionPerDonor: data.commissionPerDonor,
    };
    const response = await api.post("/sub-agents", payload);
    return mapSubAgent(response.data.data);
  },
  async updateStatus(id: string, isActive: boolean): Promise<SubAgent> {
    const response = await api.put(`/sub-agents/${id}`, {
      isActive,
    });

    return mapSubAgent(response.data.data);
  },

  // Update just the commission rate, independent of active/inactive status.
  async updateCommission(
    id: string,
    commissionPerDonor: number,
  ): Promise<SubAgent> {
    const response = await api.put(`/sub-agents/${id}`, {
      commissionPerDonor,
    });

    return mapSubAgent(response.data.data);
  },
};
