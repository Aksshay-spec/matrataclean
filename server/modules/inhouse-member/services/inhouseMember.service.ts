// server/modules/inhouse-member/services/inhouseMember.service.ts
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { INHOUSE_MEMBER_EVENTS } from "../../../shared/logger/events/inhouseMember.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import type {
  CreateInHouseMemberInput,
  InHouseMemberRole,
  UpdateInHouseMemberInput,
} from "../types/inhouseMember.types";

const SALT_ROUNDS = 10;
const INHOUSE_ROLES: InHouseMemberRole[] = ["AGENT", "SUB_AGENT"];

const INHOUSE_MEMBER_INCLUDE = {
  subAgentBusinessRule: true,
  // NEW — resolves assignedAgentId -> the Agent's own name/displayCode
  // in one query, so the Member List / detail panel can show "Assigned
  // to: <Agent name>" without a second round trip.
  assignedAgent: { select: { id: true, name: true, displayCode: true } },
} as const;

function toSummary(user: any) {
  const { passwordHash, subAgentBusinessRule, assignedAgent, ...rest } = user;
  return {
    ...rest,
    commissionPerDonor: subAgentBusinessRule?.commissionPerDonor ?? null,
    assignedAgentId: assignedAgent?.id ?? user.assignedAgentId ?? null,
    assignedAgentName: assignedAgent?.name ?? null,
  };
}

class InHouseMemberService {
  /**
   * Create an in-house member — either an Agent or a Sub-Agent, decided by
   * `payload.role`. `createdById` records who created the account (an
   * Admin, or — when a Sub-Agent is being created by an Agent — the
   * Agent's own id). It's optional so old call sites keep working.
   *
   * NEW — `assignedAgentId`. Only ever meaningful for role SUB_AGENT.
   * The Agent-side controller (agentSubAgent.controller.ts) passes its
   * own id here — an Agent creating their own Sub-Agent immediately and
   * permanently owns them, no separate assignment step needed. The
   * Admin-side controller (inhouseMember.controller.ts) never passes
   * this, so a Sub-Agent Admin creates directly starts out unassigned
   * and has to be placed under an Agent afterwards via the separate
   * Assign Sub-Agents page (assignSubAgent.service.ts).
   */
  async createMember(
    payload: CreateInHouseMemberInput,
    requestId?: string,
    createdById?: string,
    assignedAgentId?: string,
  ) {
    const id = randomUUID();
    const codePrefix = payload.role === "AGENT" ? "AGENT" : "SUBAGENT";
    const displayCode = generateDisplayCode(id, codePrefix);
    const passwordHash = await bcrypt.hash(payload.password, SALT_ROUNDS);

    try {
      const member = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            id,
            displayCode,
            name: payload.name,
            email: payload.email,
            phoneNumber: payload.phoneNumber,
            address: payload.address,
            state: payload.state,
            city: payload.city,
            passwordHash,
            role: payload.role,
            mustResetPassword: true,
            createdById: createdById ?? null,
            assignedAgentId:
              payload.role === "SUB_AGENT" ? (assignedAgentId ?? null) : null,
          },
        });

        if (
          payload.role === "SUB_AGENT" &&
          payload.commissionPerDonor !== undefined
        ) {
          await tx.subAgentBusinessRule.create({
            data: {
              subAgentId: user.id,
              commissionPerDonor: payload.commissionPerDonor,
            },
          });
        }

        return tx.user.findUniqueOrThrow({
          where: { id: user.id },
          include: INHOUSE_MEMBER_INCLUDE,
        });
      });

      await logger.logSuccess({
        module: "INHOUSE_MEMBER",
        event: INHOUSE_MEMBER_EVENTS.CREATE_MEMBER,
        message: `${payload.role === "AGENT" ? "Agent" : "Sub-Agent"} Created Successfully`,
        requestId,
        metadata: {
          memberId: member.id,
          displayCode: member.displayCode,
          role: payload.role,
          createdById: createdById ?? null,
          assignedAgentId: assignedAgentId ?? null,
          commissionPerDonor: payload.commissionPerDonor ?? null,
        },
      });

      return toSummary(member);
    } catch (error: any) {
      if (error.code === "P2002") {
        await logger.logFailed({
          module: "INHOUSE_MEMBER",
          event: INHOUSE_MEMBER_EVENTS.DUPLICATE_CONTACT,
          message: "Duplicate email or phone number",
          requestId,
          metadata: { email: payload.email, phoneNumber: payload.phoneNumber },
        });
        throw new Error("CONTACT_ALREADY_EXISTS");
      }
      throw error;
    }
  }

  async checkContactExists(
    email?: string,
    phoneNumber?: string,
  ): Promise<boolean> {
    if (!email && !phoneNumber) return false;

    const or: any[] = [];
    if (email) or.push({ email });
    if (phoneNumber) or.push({ phoneNumber });

    const user = await prisma.user.findFirst({
      where: { OR: or },
      select: { id: true },
    });
    return !!user;
  }

  /** ADMIN — every in-house member (Agent + Sub-Agent). */
  async getAllMembers(role?: InHouseMemberRole) {
    const members = await prisma.user.findMany({
      where: { role: role ? role : { in: INHOUSE_ROLES } },
      orderBy: { createdAt: "desc" },
      include: INHOUSE_MEMBER_INCLUDE,
    });
    return members.map(toSummary);
  }

  async getMemberById(id: string) {
    const member = await prisma.user.findFirst({
      where: { id, role: { in: INHOUSE_ROLES } },
      include: INHOUSE_MEMBER_INCLUDE,
    });
    return member ? toSummary(member) : null;
  }

  /** ADMIN update path — can touch any Agent/Sub-Agent. */
  async updateMember(
    id: string,
    payload: UpdateInHouseMemberInput,
    requestId?: string,
  ) {
    const existing = await prisma.user.findFirst({
      where: { id, role: { in: INHOUSE_ROLES } },
    });
    if (!existing) throw new Error("MEMBER_NOT_FOUND");

    return this._applyUpdate(existing, payload, requestId);
  }

  // ── Agent-scoped methods ─────────────────────────────────────────────
  // These never touch Agents or another Agent's Sub-Agents — every query
  // is filtered by role SUB_AGENT + assignedAgentId = agentId.
  //
  // CHANGED — this used to filter by `createdById: agentId` ("Sub-Agents
  // THIS Agent personally created"). That's wrong the moment an Admin
  // can also create a Sub-Agent and hand it to an Agent afterwards
  // (assignSubAgent.service.ts): a Sub-Agent Admin created and assigned
  // to Agent A would never show up for Agent A under the old
  // `createdById` filter (createdById would be the Admin's id, not
  // Agent A's), while — before this fix — nothing stopped it from
  // appearing to every OTHER Agent too, since no scoping keyed on
  // "which Agent owns this Sub-Agent" existed for Admin-created rows at
  // all. `assignedAgentId` is now the single source of truth for "which
  // Agent this Sub-Agent belongs to", set automatically for
  // Agent-created Sub-Agents and explicitly by Admin for the rest — see
  // its comment on the User model in schema.prisma.
  async getSubAgentsForAgent(agentId: string) {
    const members = await prisma.user.findMany({
      where: { role: "SUB_AGENT", assignedAgentId: agentId },
      orderBy: { createdAt: "desc" },
      include: INHOUSE_MEMBER_INCLUDE,
    });
    return members.map(toSummary);
  }

  async getSubAgentByIdForAgent(agentId: string, id: string) {
    const member = await prisma.user.findFirst({
      where: { id, role: "SUB_AGENT", assignedAgentId: agentId },
      include: INHOUSE_MEMBER_INCLUDE,
    });
    return member ? toSummary(member) : null;
  }

  async updateSubAgentForAgent(
    agentId: string,
    id: string,
    payload: UpdateInHouseMemberInput,
    requestId?: string,
  ) {
    const existing = await prisma.user.findFirst({
      where: { id, role: "SUB_AGENT", assignedAgentId: agentId },
    });
    if (!existing) throw new Error("MEMBER_NOT_FOUND");

    // An agent can never re-activate/deactivate via a stray isActive-only
    // payload trick to escape scope — existing lookup above already
    // guarantees ownership, so this is just the same update routine.
    return this._applyUpdate(existing, payload, requestId);
  }

  // ── Shared update routine ────────────────────────────────────────────
  private async _applyUpdate(
    existing: { id: string; role: string },
    payload: UpdateInHouseMemberInput,
    requestId?: string,
  ) {
    const { commissionPerDonor, ...userPayload } = payload;

    try {
      const member = await prisma.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id: existing.id },
          data: { ...userPayload },
        });

        if (existing.role === "SUB_AGENT" && commissionPerDonor !== undefined) {
          await tx.subAgentBusinessRule.upsert({
            where: { subAgentId: existing.id },
            update: { commissionPerDonor },
            create: { subAgentId: existing.id, commissionPerDonor },
          });
        }

        return tx.user.findUniqueOrThrow({
          where: { id: updated.id },
          include: INHOUSE_MEMBER_INCLUDE,
        });
      });

      await logger.logAudit({
        module: "INHOUSE_MEMBER",
        event: INHOUSE_MEMBER_EVENTS.UPDATE_MEMBER,
        message: "In-House Member Updated",
        requestId,
        metadata: { memberId: member.id },
      });

      return toSummary(member);
    } catch (error: any) {
      if (error.code === "P2002") {
        throw new Error("CONTACT_ALREADY_EXISTS");
      }
      throw error;
    }
  }
}

export const inhouseMemberService = new InHouseMemberService();