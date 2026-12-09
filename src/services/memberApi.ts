// src/services/memberApi.ts
//
// The API calls for Agents / Sub-Agents. The admin screens (/inhouse-members)
// and the agent's own Sub-Agent screens (/agent/sub-agents) expose the same
// operations on different base paths, so both are built from this one factory
// — see inHouseMemberService.ts and agent/AgentSubAgentService.ts.
import { api } from "@/lib/api";
import type {
  CreateMemberInput,
  InHouseMember,
  InHouseMemberRole,
} from "@/types/inhouseMember";

/** A member exactly as the API sends it (optional fields may be missing / null). */
type MemberRecord = {
  id: string;
  displayCode: string;
  name: string;
  role: InHouseMemberRole;
  isActive: boolean;
  mustResetPassword: boolean;
  email?: string | null;
  phoneNumber?: string | null;
  address?: string | null;
  state?: string | null;
  city?: string | null;
  /** A database decimal, so it can arrive as a string like "150.50". */
  commissionPerDonor?: string | number | null;
  assignedAgentId?: string | null;
  assignedAgentName?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
  updatedAt: string;
};

function mapMember(record: MemberRecord): InHouseMember {
  return {
    id: record.id,
    displayCode: record.displayCode,
    name: record.name,
    email: record.email ?? null,
    phoneNumber: record.phoneNumber ?? null,
    address: record.address ?? null,
    state: record.state ?? null,
    city: record.city ?? null,
    role: record.role,
    isActive: record.isActive,
    mustResetPassword: record.mustResetPassword,
    commissionPerDonor:
      record.commissionPerDonor !== undefined &&
      record.commissionPerDonor !== null
        ? Number(record.commissionPerDonor)
        : null,
    assignedAgentId: record.assignedAgentId ?? null,
    assignedAgentName: record.assignedAgentName ?? null,
    lastLoginAt: record.lastLoginAt ?? null,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

export function createMemberApi(basePath: string) {
  return {
    /** `role` narrows the list to just Agents or just Sub-Agents (admin only). */
    async list(role?: InHouseMemberRole): Promise<InHouseMember[]> {
      const response = await api.get(basePath, {
        params: role ? { role } : undefined,
      });
      const records: MemberRecord[] = response.data?.data ?? [];
      return records.map(mapMember);
    },

    async getById(id: string): Promise<InHouseMember | null> {
      const response = await api.get(`${basePath}/${id}`);
      return response.data?.data ? mapMember(response.data.data) : null;
    },

    /** Existence-only check. Pass whichever of email / phone you have. */
    async checkContactExists(options: {
      email?: string;
      phoneNumber?: string;
    }): Promise<boolean> {
      const response = await api.get(`${basePath}/check-contact`, {
        params: {
          email: options.email || undefined,
          phoneNumber: options.phoneNumber || undefined,
        },
      });
      return Boolean(response.data?.data?.exists);
    },

    async create(input: CreateMemberInput): Promise<InHouseMember> {
      const payload = {
        role: input.role,
        name: input.name,
        email: input.email || undefined,
        phoneNumber: input.phoneNumber || undefined,
        address: input.address,
        state: input.state,
        city: input.city,
        password: input.password,
        // The commission only ever applies to Sub-Agents.
        commissionPerDonor:
          input.role === "AGENT" ? undefined : input.commissionPerDonor,
      };
      const response = await api.post(basePath, payload);
      return mapMember(response.data.data);
    },

    async updateStatus(id: string, isActive: boolean): Promise<InHouseMember> {
      const response = await api.put(`${basePath}/${id}`, { isActive });
      return mapMember(response.data.data);
    },

    async updateCommission(
      id: string,
      commissionPerDonor: number,
    ): Promise<InHouseMember> {
      const response = await api.put(`${basePath}/${id}`, {
        commissionPerDonor,
      });
      return mapMember(response.data.data);
    },
  };
}

/** The shape of both `inHouseMemberService` and `agentSubAgentService`. */
export type MemberApi = ReturnType<typeof createMemberApi>;