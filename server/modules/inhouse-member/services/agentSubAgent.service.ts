// server/modules/inhouse-member/services/agentSubAgent.service.ts
//
// What an AGENT can do with their OWN Sub-Agents.
//
// "Own" means `assignedAgentId = <this agent>` — the single source of truth
// for which Agent a Sub-Agent belongs to. It is set automatically when an
// Agent creates a Sub-Agent, and by the Admin (assignSubAgent.service.ts) for
// Sub-Agents the Admin created. (Filtering on `createdById` would be wrong:
// an Admin-created Sub-Agent handed to Agent A has the Admin as its creator.)
import { prisma } from "../../../config/db";
import { HttpError } from "../../../shared/errors/HttpError";
import { INHOUSE_MEMBER_INCLUDE } from "../constants/inhouseMember.constants";
import { inhouseMemberErrors } from "../errors/inhouseMember.errors";
import type {
  CreateSubAgentByAgentInput,
  InHouseMemberSummary,
  UpdateInHouseMemberInput,
} from "../types/inhouseMember.types";
import { toMemberSummary } from "../utils/memberSummary.mapper";
import { inhouseMemberService } from "./inhouseMember.service";
import { saveMemberUpdate } from "./saveMemberUpdate";

/**
 * The filter that limits every query to one Agent's own Sub-Agents.
 *
 * Prisma treats an `undefined` filter value as "no filter", so a missing
 * agent id would silently return EVERY Sub-Agent. Refuse instead.
 */
function ownedBy(agentId: string) {
  if (!agentId) throw new HttpError(401, "Unauthorized.");
  return { role: "SUB_AGENT" as const, assignedAgentId: agentId };
}

class AgentSubAgentService {
  /** An Agent creates a Sub-Agent — it belongs to that Agent from the start. */
  async createSubAgent(
    agentId: string,
    payload: CreateSubAgentByAgentInput,
    requestId?: string,
  ): Promise<InHouseMemberSummary> {
    return inhouseMemberService.createMember(
      { ...payload, role: "SUB_AGENT" },
      { requestId, createdById: agentId, assignedAgentId: agentId },
    );
  }

  async listSubAgents(agentId: string): Promise<InHouseMemberSummary[]> {
    const members = await prisma.user.findMany({
      where: ownedBy(agentId),
      orderBy: { createdAt: "desc" },
      include: INHOUSE_MEMBER_INCLUDE,
    });
    return members.map(toMemberSummary);
  }

  async getSubAgent(
    agentId: string,
    id: string,
  ): Promise<InHouseMemberSummary | null> {
    const member = await prisma.user.findFirst({
      where: { id, ...ownedBy(agentId) },
      include: INHOUSE_MEMBER_INCLUDE,
    });
    return member ? toMemberSummary(member) : null;
  }

  async updateSubAgent(
    agentId: string,
    id: string,
    payload: UpdateInHouseMemberInput,
    requestId?: string,
  ): Promise<InHouseMemberSummary> {
    // The lookup is what enforces ownership: a Sub-Agent that belongs to
    // another Agent simply isn't found.
    const existing = await prisma.user.findFirst({
      where: { id, ...ownedBy(agentId) },
      select: { id: true, role: true },
    });
    if (!existing) throw inhouseMemberErrors.subAgentNotFound();

    return saveMemberUpdate(existing, payload, requestId);
  }
}

export const agentSubAgentService = new AgentSubAgentService();