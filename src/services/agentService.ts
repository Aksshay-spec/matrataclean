// frontend/src/services/agentService.ts
import { api } from "@/lib/api";

export type Agent = {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  role: "AGENT";
  isActive: boolean;
  mustResetPassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function mapAgent(user: any): Agent {
  return {
    id: user.id,
    displayCode: user.displayCode,
    name: user.name,
    email: user.email ?? null,
    phoneNumber: user.phoneNumber ?? null,
    role: user.role,
    isActive: user.isActive,
    mustResetPassword: user.mustResetPassword,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export const agentService = {
  async list(): Promise<Agent[]> {
    const response = await api.get("/agents");
    const agents: any[] = response.data?.data ?? [];
    return agents.map(mapAgent);
  },

  async getById(id: string): Promise<Agent | null> {
    const response = await api.get(`/agents/${id}`);
    return response.data?.data ? mapAgent(response.data.data) : null;
  },

  // Existence-only check, safe for any role. Pass whichever of
  // email/phoneNumber you have; omit the other.
  async checkContactExists(opts: {
    email?: string;
    phoneNumber?: string;
  }): Promise<boolean> {
    const response = await api.get("/agents/check-contact", {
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
    // Required — the admin sets this in the form.
    password: string;
  }): Promise<Agent> {
    const payload = {
      name: data.name,
      email: data.email || undefined,
      phoneNumber: data.phoneNumber || undefined,
      password: data.password,
    };
    const response = await api.post("/agents", payload);
    return mapAgent(response.data.data);
  },

  async updateStatus(id: string, isActive: boolean): Promise<Agent> {
    const response = await api.put(`/agents/${id}`, {
      isActive,
    });

    return mapAgent(response.data.data);
  },
};
