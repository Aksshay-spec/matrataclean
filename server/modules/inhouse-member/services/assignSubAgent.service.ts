// server/modules/inhouse-member/services/assignSubAgent.service.ts
//
// Admin-only: permanently place an existing Sub-Agent under an Agent.
//
// Business rules:
//   - An Agent can have many Sub-Agents.
//   - A Sub-Agent belongs to ONE Agent for its whole lifetime. Once
//     assignedAgentId is set it can never move to a different Agent.
//   - Sub-Agents an Agent creates are assigned to that Agent at creation, so
//     this only ever does real work for Admin-created, still-unassigned ones.
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { INHOUSE_MEMBER_EVENTS } from "../../../shared/logger/events/inhouseMember.events";
import { INHOUSE_MEMBER_INCLUDE } from "../constants/inhouseMember.constants";
import { inhouseMemberErrors } from "../errors/inhouseMember.errors";
import type {
  AssignSubAgentInput,
  AssignSubAgentResult,
  AssignableAgentSummary,
  AssignableSubAgentSummary,
} from "../types/assignSubAgent.types";
import { toMemberSummary } from "../utils/memberSummary.mapper";

interface AssignmentContext {
  subAgent: { id: string; name: string };
  agent: { id: string; name: string };
  requestId?: string;
  actingAdminId?: string;
}

class AssignSubAgentService {
  /** The Agent list on the Assign Sub-Agents page. */
  async listAssignableAgents(): Promise<AssignableAgentSummary[]> {
    const agents = await prisma.user.findMany({
      where: { role: "AGENT" },
      orderBy: { name: "asc" },
      select: {
        id: true,
        displayCode: true,
        name: true,
        phoneNumber: true,
        email: true,
        isActive: true,
        _count: { select: { assignedSubAgents: true } },
      },
    });

    return agents.map(({ _count, ...agent }) => ({
      ...agent,
      assignedSubAgentCount: _count.assignedSubAgents,
    }));
  }

  /**
   * Every Sub-Agent, assigned or not, with its Agent (if any) resolved so the
   * page can show "Unassigned" / "Assigned to <Agent>" without extra calls.
   * The page offers only the unassigned ones for picking.
   */
  async listSubAgentsWithAssignment(): Promise<AssignableSubAgentSummary[]> {
    const subAgents = await prisma.user.findMany({
      where: { role: "SUB_AGENT" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        displayCode: true,
        name: true,
        phoneNumber: true,
        email: true,
        state: true,
        city: true,
        isActive: true,
        createdAt: true,
        assignedAgentId: true,
        assignedAgent: { select: { name: true, displayCode: true } },
      },
    });

    return subAgents.map(({ assignedAgent, ...subAgent }) => ({
      ...subAgent,
      assignedAgentName: assignedAgent?.name ?? null,
      assignedAgentDisplayCode: assignedAgent?.displayCode ?? null,
    }));
  }

  /**
   * Permanently assigns `subAgentId` to `agentId`.
   *
   * Repeating the SAME assignment is a harmless success (`alreadyAssigned`),
   * because the state the caller wanted is already true. Assigning a
   * Sub-Agent that belongs to a DIFFERENT Agent is rejected.
   */
  async assignSubAgentToAgent(
    input: AssignSubAgentInput,
    requestId?: string,
    actingAdminId?: string,
  ): Promise<AssignSubAgentResult> {
    const [subAgent, agent] = await Promise.all([
      prisma.user.findUnique({
        where: { id: input.subAgentId },
        select: { id: true, name: true, role: true, assignedAgentId: true },
      }),
      prisma.user.findUnique({
        where: { id: input.agentId },
        select: { id: true, name: true, role: true },
      }),
    ]);

    if (!subAgent || subAgent.role !== "SUB_AGENT") {
      throw inhouseMemberErrors.subAgentNotFound();
    }
    if (!agent || agent.role !== "AGENT") {
      throw inhouseMemberErrors.agentNotFound();
    }

    const context: AssignmentContext = {
      subAgent,
      agent,
      requestId,
      actingAdminId,
    };

    if (subAgent.assignedAgentId) {
      return this.resolveExistingAssignment(subAgent.assignedAgentId, context);
    }

    // Only assign if it is STILL unassigned. Doing the check inside the UPDATE
    // (instead of read-then-write) means two admins assigning the same
    // Sub-Agent at the same moment can't both win.
    const { count } = await prisma.user.updateMany({
      where: { id: subAgent.id, assignedAgentId: null },
      data: { assignedAgentId: agent.id },
    });

    if (count === 0) {
      // Someone else assigned it between our read and our write.
      const current = await prisma.user.findUnique({
        where: { id: subAgent.id },
        select: { assignedAgentId: true },
      });
      if (!current?.assignedAgentId) throw inhouseMemberErrors.subAgentNotFound();
      return this.resolveExistingAssignment(current.assignedAgentId, context);
    }

    await logger.logAudit({
      module: "INHOUSE_MEMBER",
      event: INHOUSE_MEMBER_EVENTS.ASSIGN_SUB_AGENT,
      message: `Sub-Agent "${subAgent.name}" assigned to Agent "${agent.name}"`,
      requestId,
      userId: actingAdminId,
      metadata: {
        subAgentId: subAgent.id,
        subAgentName: subAgent.name,
        agentId: agent.id,
        agentName: agent.name,
      },
    });

    return { ...(await this.loadSummary(subAgent.id)), alreadyAssigned: false };
  }

  // ───────────────────────────── private helpers ─────────────────────────────

  /**
   * The Sub-Agent already has an Agent: same Agent -> success (repeat),
   * different Agent -> logged and rejected.
   */
  private async resolveExistingAssignment(
    currentAgentId: string,
    { subAgent, agent, requestId, actingAdminId }: AssignmentContext,
  ): Promise<AssignSubAgentResult> {
    if (currentAgentId !== agent.id) {
      await logger.logFailed({
        module: "INHOUSE_MEMBER",
        event: INHOUSE_MEMBER_EVENTS.ASSIGN_SUB_AGENT_REJECTED,
        message:
          "Rejected re-assignment attempt — Sub-Agent already belongs to a different Agent",
        requestId,
        userId: actingAdminId,
        metadata: {
          subAgentId: subAgent.id,
          currentAgentId,
          attemptedAgentId: agent.id,
        },
      });
      throw inhouseMemberErrors.alreadyAssignedToAnotherAgent();
    }

    return { ...(await this.loadSummary(subAgent.id)), alreadyAssigned: true };
  }

  private async loadSummary(subAgentId: string) {
    const member = await prisma.user.findUniqueOrThrow({
      where: { id: subAgentId },
      include: INHOUSE_MEMBER_INCLUDE,
    });
    return toMemberSummary(member);
  }
}

export const assignSubAgentService = new AssignSubAgentService();