// src/services/assignSubAgentService.ts
//
// ADMIN — place an existing Sub-Agent under an Agent. It has its own service
// because it talks to its own backend routes
// (/api/inhouse-members/assign-sub-agents).
import { api } from "@/lib/api";
import type { AssignableAgent, AssignableSubAgent } from "@/types/assignSubAgent";

export type { AssignableAgent, AssignableSubAgent } from "@/types/assignSubAgent";

const BASE_PATH = "/inhouse-members/assign-sub-agents";

type AgentRecord = Omit<AssignableAgent, "phoneNumber" | "email" | "assignedSubAgentCount"> & {
  phoneNumber?: string | null;
  email?: string | null;
  assignedSubAgentCount?: number;
};

type SubAgentRecord = Omit<
  AssignableSubAgent,
  | "phoneNumber"
  | "email"
  | "state"
  | "city"
  | "assignedAgentId"
  | "assignedAgentName"
  | "assignedAgentDisplayCode"
> & {
  phoneNumber?: string | null;
  email?: string | null;
  state?: string | null;
  city?: string | null;
  assignedAgentId?: string | null;
  assignedAgentName?: string | null;
  assignedAgentDisplayCode?: string | null;
};

function mapAgent(record: AgentRecord): AssignableAgent {
  return {
    id: record.id,
    displayCode: record.displayCode,
    name: record.name,
    phoneNumber: record.phoneNumber ?? null,
    email: record.email ?? null,
    isActive: record.isActive,
    assignedSubAgentCount: record.assignedSubAgentCount ?? 0,
  };
}

function mapSubAgent(record: SubAgentRecord): AssignableSubAgent {
  return {
    id: record.id,
    displayCode: record.displayCode,
    name: record.name,
    phoneNumber: record.phoneNumber ?? null,
    email: record.email ?? null,
    state: record.state ?? null,
    city: record.city ?? null,
    isActive: record.isActive,
    createdAt: record.createdAt,
    assignedAgentId: record.assignedAgentId ?? null,
    assignedAgentName: record.assignedAgentName ?? null,
    assignedAgentDisplayCode: record.assignedAgentDisplayCode ?? null,
  };
}

export const assignSubAgentService = {
  async listAgents(): Promise<AssignableAgent[]> {
    const response = await api.get(`${BASE_PATH}/agents`);
    const records: AgentRecord[] = response.data?.data ?? [];
    return records.map(mapAgent);
  },

  async listSubAgents(): Promise<AssignableSubAgent[]> {
    const response = await api.get(`${BASE_PATH}/sub-agents`);
    const records: SubAgentRecord[] = response.data?.data ?? [];
    return records.map(mapSubAgent);
  },

  /** Permanently places one Sub-Agent under an Agent. */
  async assign(subAgentId: string, agentId: string): Promise<AssignableSubAgent> {
    const response = await api.post(BASE_PATH, { subAgentId, agentId });
    return mapSubAgent(response.data.data);
  },
};