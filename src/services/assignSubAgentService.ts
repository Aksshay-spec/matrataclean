// frontend/src/services/admin/assignSubAgentService.ts
//
// NEW — service for the Admin-only "assign an existing Sub-Agent to an
// Agent" page. Kept as its own file (not bolted onto
// InHouseCreateMemberService.ts) since it talks to its own, separate
// backend route module.
import { api } from "@/lib/api";

export type AssignableAgent = {
  id: string;
  displayCode: string;
  name: string;
  phoneNumber: string | null;
  email: string | null;
  isActive: boolean;
  assignedSubAgentCount: number;
};

export type AssignableSubAgent = {
  id: string;
  displayCode: string;
  name: string;
  phoneNumber: string | null;
  email: string | null;
  state: string | null;
  city: string | null;
  isActive: boolean;
  createdAt: string;
  // Null = unassigned and available to pick an Agent for. Non-null =
  // already permanently placed and locked.
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  assignedAgentDisplayCode: string | null;
};

function mapAgent(agent: any): AssignableAgent {
  return {
    id: agent.id,
    displayCode: agent.displayCode,
    name: agent.name,
    phoneNumber: agent.phoneNumber ?? null,
    email: agent.email ?? null,
    isActive: agent.isActive,
    assignedSubAgentCount: agent.assignedSubAgentCount ?? 0,
  };
}

function mapSubAgent(subAgent: any): AssignableSubAgent {
  return {
    id: subAgent.id,
    displayCode: subAgent.displayCode,
    name: subAgent.name,
    phoneNumber: subAgent.phoneNumber ?? null,
    email: subAgent.email ?? null,
    state: subAgent.state ?? null,
    city: subAgent.city ?? null,
    isActive: subAgent.isActive,
    createdAt: subAgent.createdAt,
    assignedAgentId: subAgent.assignedAgentId ?? null,
    assignedAgentName: subAgent.assignedAgentName ?? null,
    assignedAgentDisplayCode: subAgent.assignedAgentDisplayCode ?? null,
  };
}

export const assignSubAgentService = {
  async listAgents(): Promise<AssignableAgent[]> {
    const response = await api.get("/inhouse-members/assign-sub-agents/agents");
    const agents: any[] = response.data?.data ?? [];
    return agents.map(mapAgent);
  },

  async listSubAgents(): Promise<AssignableSubAgent[]> {
    const response = await api.get(
      "/inhouse-members/assign-sub-agents/sub-agents",
    );
    const subAgents: any[] = response.data?.data ?? [];
    return subAgents.map(mapSubAgent);
  },

  async assign(
    subAgentId: string,
    agentId: string,
  ): Promise<AssignableSubAgent> {
    const response = await api.post("/inhouse-members/assign-sub-agents", {
      subAgentId,
      agentId,
    });
    return mapSubAgent(response.data.data);
  },
};