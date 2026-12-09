// src/services/agent/AgentSubAgentService.ts
//
// AGENT — manage the Sub-Agents that belong to the logged-in Agent
// (/api/agent/sub-agents). Every account created here is a Sub-Agent, so no
// `role` is sent.
import { createMemberApi } from "@/services/memberApi";
import type { InHouseMember } from "@/types/inhouseMember";

/** A Sub-Agent as the Agent sees it — same shape as any in-house member. */
export type AgentSubAgent = InHouseMember;

export const agentSubAgentService = createMemberApi("/agent/sub-agents");