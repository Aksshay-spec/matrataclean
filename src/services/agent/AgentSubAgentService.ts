// frontend/src/services/agent/AgentSubAgentService.ts
import { api } from "@/lib/api";

export type AgentSubAgent = {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  address: string | null;
  state: string | null;
  city: string | null;
  isActive: boolean;
  mustResetPassword: boolean;
  commissionPerDonor: number | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function mapSubAgent(user: any): AgentSubAgent {
  return {
    id: user.id,
    displayCode: user.displayCode,
    name: user.name,
    email: user.email ?? null,
    phoneNumber: user.phoneNumber ?? null,
    address: user.address ?? null,
    state: user.state ?? null,
    city: user.city ?? null,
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

export const agentSubAgentService = {
  // Only Sub-Agents created by the logged-in Agent.
  async list(): Promise<AgentSubAgent[]> {
    const response = await api.get("/agent/sub-agents");
    const members: any[] = response.data?.data ?? [];
    return members.map(mapSubAgent);
  },

  async getById(id: string): Promise<AgentSubAgent | null> {
    const response = await api.get(`/agent/sub-agents/${id}`);
    return response.data?.data ? mapSubAgent(response.data.data) : null;
  },

  async checkContactExists(opts: {
    email?: string;
    phoneNumber?: string;
  }): Promise<boolean> {
    const response = await api.get("/agent/sub-agents/check-contact", {
      params: {
        email: opts.email || undefined,
        phoneNumber: opts.phoneNumber || undefined,
      },
    });
    return Boolean(response.data?.data?.exists);
  },

  // No `role` field — every account created here is a Sub-Agent.
  async create(data: {
    name: string;
    email?: string;
    phoneNumber?: string;
    address: string;
    state: string;
    city: string;
    password: string;
    commissionPerDonor?: number;
  }): Promise<AgentSubAgent> {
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
    const response = await api.post("/agent/sub-agents", payload);
    return mapSubAgent(response.data.data);
  },

  async updateStatus(id: string, isActive: boolean): Promise<AgentSubAgent> {
    const response = await api.put(`/agent/sub-agents/${id}`, { isActive });
    return mapSubAgent(response.data.data);
  },

  async updateCommission(
    id: string,
    commissionPerDonor: number,
  ): Promise<AgentSubAgent> {
    const response = await api.put(`/agent/sub-agents/${id}`, {
      commissionPerDonor,
    });
    return mapSubAgent(response.data.data);
  },
};