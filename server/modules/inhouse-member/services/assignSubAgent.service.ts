// server/modules/inhouse-member/services/assignSubAgent.service.ts
//
// NEW — Admin-only feature: permanently place an existing Sub-Agent
// (created either by Admin via /inhouse-members, or — already
// auto-assigned at creation time — by an Agent via /agent/sub-agents)
// under a specific Agent.
//
// Business rules (from the client requirement this implements):
//   - An Agent can have many Sub-Agents.
//   - A Sub-Agent can only ever belong to ONE Agent, for its whole
//     lifetime. Once assignedAgentId is set, it can never be changed to
//     a different Agent again — see assignSubAgentToAgent() below.
//   - Every Agent-created Sub-Agent is already assigned to that Agent
//     the moment it's created (see inhouseMemberService.createMember),
//     so this feature only ever needs to actually DO something for
//     Sub-Agents that were created by Admin and are still unassigned.

import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { INHOUSE_MEMBER_EVENTS } from "../../../shared/logger/events/inhouseMember.events";
import type {
  AssignSubAgentInput,
  AssignableAgentSummary,
  AssignableSubAgentSummary,
} from "../types/assignSubAgent.types";

class AssignSubAgentService {
  /** The Agent dropdown/list on the Assign Sub-Agents page. */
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

    return agents.map((agent) => ({
      id: agent.id,
      displayCode: agent.displayCode,
      name: agent.name,
      phoneNumber: agent.phoneNumber,
      email: agent.email,
      isActive: agent.isActive,
      assignedSubAgentCount: agent._count.assignedSubAgents,
    }));
  }

  /**
   * Every Sub-Agent, assigned or not, with its current Agent (if any)
   * resolved so the page can show "Unassigned" vs "Assigned to <Agent>"
   * without a second call per row.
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
        assignedAgent: {
          select: { name: true, displayCode: true },
        },
      },
    });

    return subAgents.map((sa) => ({
      id: sa.id,
      displayCode: sa.displayCode,
      name: sa.name,
      phoneNumber: sa.phoneNumber,
      email: sa.email,
      state: sa.state,
      city: sa.city,
      isActive: sa.isActive,
      createdAt: sa.createdAt,
      assignedAgentId: sa.assignedAgentId,
      assignedAgentName: sa.assignedAgent?.name ?? null,
      assignedAgentDisplayCode: sa.assignedAgent?.displayCode ?? null,
    }));
  }

  /**
   * Permanently assigns `subAgentId` to `agentId`.
   *
   * Idempotent for a repeat of the SAME assignment (re-submitting the
   * same pair is treated as a no-op success, not an error, since the
   * end state the caller wanted is already true). Rejected outright if
   * the Sub-Agent is already assigned to a DIFFERENT Agent — a
   * Sub-Agent is never moved between Agents once placed.
   */
  async assignSubAgentToAgent(
    input: AssignSubAgentInput,
    requestId?: string,
    actingAdminId?: string,
  ) {
    const [subAgent, agent] = await Promise.all([
      prisma.user.findUnique({
        where: { id: input.subAgentId },
        select: { id: true, name: true, role: true, assignedAgentId: true },
      }),
      prisma.user.findUnique({
        where: { id: input.agentId },
        select: { id: true, name: true, role: true, isActive: true },
      }),
    ]);

    if (!subAgent || subAgent.role !== "SUB_AGENT") {
      throw new Error("SUB_AGENT_NOT_FOUND");
    }
    if (!agent || agent.role !== "AGENT") {
      throw new Error("AGENT_NOT_FOUND");
    }

    if (subAgent.assignedAgentId && subAgent.assignedAgentId !== agent.id) {
      await logger.logFailed({
        module: "INHOUSE_MEMBER",
        event: INHOUSE_MEMBER_EVENTS.ASSIGN_SUB_AGENT_REJECTED,
        message:
          "Rejected re-assignment attempt — Sub-Agent already belongs to a different Agent",
        requestId,
        userId: actingAdminId,
        metadata: {
          subAgentId: subAgent.id,
          currentAgentId: subAgent.assignedAgentId,
          attemptedAgentId: agent.id,
        },
      });
      throw new Error("ALREADY_ASSIGNED_TO_ANOTHER_AGENT");
    }

    // Already assigned to this exact Agent — nothing to do, but not an
    // error either (re-submitting the same choice should feel like
    // success, not a validation failure).
    if (subAgent.assignedAgentId === agent.id) {
      const existing = await prisma.user.findUniqueOrThrow({
        where: { id: subAgent.id },
        include: {
          subAgentBusinessRule: true,
          assignedAgent: { select: { id: true, name: true, displayCode: true } },
        },
      });
      const { passwordHash, subAgentBusinessRule, assignedAgent, ...rest } =
        existing as any;
      return {
        ...rest,
        commissionPerDonor: subAgentBusinessRule?.commissionPerDonor ?? null,
        assignedAgentId: assignedAgent?.id ?? null,
        assignedAgentName: assignedAgent?.name ?? null,
        alreadyAssigned: true,
      };
    }

    const updated = await prisma.user.update({
      where: { id: subAgent.id },
      data: { assignedAgentId: agent.id },
      include: {
        subAgentBusinessRule: true,
        assignedAgent: { select: { id: true, name: true, displayCode: true } },
      },
    });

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

    const {
      passwordHash,
      subAgentBusinessRule,
      assignedAgent,
      ...rest
    } = updated as any;
    return {
      ...rest,
      commissionPerDonor: subAgentBusinessRule?.commissionPerDonor ?? null,
      assignedAgentId: assignedAgent?.id ?? null,
      assignedAgentName: assignedAgent?.name ?? null,
      alreadyAssigned: false,
    };
  }
}

export const assignSubAgentService = new AssignSubAgentService();