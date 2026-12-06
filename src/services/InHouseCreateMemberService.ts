// frontend/src/services/InHouseCreateMemberService.ts
import { api } from "@/lib/api";

export type InHouseMemberRole = "AGENT" | "SUB_AGENT";

export type InHouseMember = {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  address: string | null;
  state: string | null;
  city: string | null;
  role: InHouseMemberRole;
  isActive: boolean;
  mustResetPassword: boolean;
  commissionPerDonor: number | null;
  // NEW — only meaningful for role === "SUB_AGENT". Null means this
  // Sub-Agent hasn't been placed under an Agent yet (only possible for
  // Sub-Agents an Admin created directly here — every Sub-Agent an
  // Agent creates themselves is auto-assigned to that Agent). Assign
  // one from the "Assign Sub-Agents" page under InHouse in the sidebar.
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function mapInHouseMember(user: any): InHouseMember {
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
    assignedAgentId: user.assignedAgentId ?? null,
    assignedAgentName: user.assignedAgentName ?? null,
    lastLoginAt: user.lastLoginAt ?? null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export const inHouseMemberService = {
  // Pass `role` to restrict the list to just Agents or just Sub-Agents.
  async list(role?: InHouseMemberRole): Promise<InHouseMember[]> {
    const response = await api.get("/inhouse-members", {
      params: role ? { role } : undefined,
    });
    const members: any[] = response.data?.data ?? [];
    return members.map(mapInHouseMember);
  },

  async getById(id: string): Promise<InHouseMember | null> {
    const response = await api.get(`/inhouse-members/${id}`);
    return response.data?.data ? mapInHouseMember(response.data.data) : null;
  },

  // Existence-only check, safe for any role. Pass whichever of
  // email/phoneNumber you have; omit the other.
  async checkContactExists(opts: {
    email?: string;
    phoneNumber?: string;
  }): Promise<boolean> {
    const response = await api.get("/inhouse-members/check-contact", {
      params: {
        email: opts.email || undefined,
        phoneNumber: opts.phoneNumber || undefined,
      },
    });
    return Boolean(response.data?.data?.exists);
  },

  async create(data: {
    role: InHouseMemberRole;
    name: string;
    email?: string;
    phoneNumber?: string;
    address: string;
    state: string;
    city: string;
    password: string;
    // Optional — no longer compulsory for Sub-Agents, and never applies to Agents.
    commissionPerDonor?: number;
  }): Promise<InHouseMember> {
    const payload = {
      role: data.role,
      name: data.name,
      email: data.email || undefined,
      phoneNumber: data.phoneNumber || undefined,
      address: data.address,
      state: data.state,
      city: data.city,
      password: data.password,
      commissionPerDonor:
        data.role === "SUB_AGENT" ? data.commissionPerDonor : undefined,
    };
    const response = await api.post("/inhouse-members", payload);
    return mapInHouseMember(response.data.data);
  },

  async updateStatus(id: string, isActive: boolean): Promise<InHouseMember> {
    const response = await api.put(`/inhouse-members/${id}`, { isActive });
    return mapInHouseMember(response.data.data);
  },

  async updateCommission(
    id: string,
    commissionPerDonor: number,
  ): Promise<InHouseMember> {
    const response = await api.put(`/inhouse-members/${id}`, {
      commissionPerDonor,
    });
    return mapInHouseMember(response.data.data);
  },
};