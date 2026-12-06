// frontend/src/services/agent/agentSubAgentDonorService.ts
import { api } from "@/lib/api";
import {
  mapSubAgentDonor,
  type SubAgentDonor,
} from "@/services/subAgent/subAgentDonorService";

export type CallStatus = "CALL_DONE" | "FOLLOW_UP";

export type AgentSubAgentDonor = SubAgentDonor & {
  callStatus?: CallStatus | null;
  callStatusUpdatedAt?: string | null;
};

function mapAgentSubAgentDonor(raw: any): AgentSubAgentDonor {
  return {
    ...mapSubAgentDonor(raw),
    callStatus: raw.callStatus ?? null,
    callStatusUpdatedAt: raw.callStatusUpdatedAt ?? null,
  };
}

export const agentSubAgentDonorService = {
  async list(): Promise<AgentSubAgentDonor[]> {
    const response = await api.get("/agent/subagent-donors");
    const rows: any[] = response.data?.data ?? [];
    return rows.map(mapAgentSubAgentDonor);
  },

  async updateCallStatus(
    id: string,
    status: CallStatus,
  ): Promise<AgentSubAgentDonor> {
    const response = await api.patch(
      `/agent/subagent-donors/${id}/call-status`,
      { status },
    );
    return mapAgentSubAgentDonor(response.data.data);
  },
};