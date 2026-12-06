// frontend/src/services/subAgentDonorAdminService.ts
import { api } from "@/lib/api";
import {
  mapSubAgentDonor,
  type SubAgentDonor,
} from "@/services/subAgent/subAgentDonorService";

export const subAgentDonorAdminService = {
  /** ADMIN — every sub-agent-added donor in the system. */
  async getAll(): Promise<SubAgentDonor[]> {
    const response = await api.get("/subagent-donors");
    const rows: any[] = response.data?.data ?? [];
    return rows.map(mapSubAgentDonor);
  },

  /** CENTER — sub-agent-added donors for this center's own requests. */
  async getForCenter(): Promise<SubAgentDonor[]> {
    const response = await api.get("/subagent-donors/center/mine");
    const rows: any[] = response.data?.data ?? [];
    return rows.map(mapSubAgentDonor);
  },
};