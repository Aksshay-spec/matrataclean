// server/modules/inhouse-member/validators/assignSubAgent.validator.ts
import { z } from "zod";

export const assignSubAgentSchema = z.object({
  subAgentId: z.string().uuid("Invalid Sub-Agent id"),
  agentId: z.string().uuid("Invalid Agent id"),
});

export type AssignSubAgentRequest = z.infer<typeof assignSubAgentSchema>;