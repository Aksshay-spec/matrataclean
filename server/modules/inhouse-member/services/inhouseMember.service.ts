// server/modules/inhouse-member/services/inhouseMember.service.ts
//
// ADMIN-side management of Agents and Sub-Agents: create, list, read, update.
// What an Agent can do with their own Sub-Agents is in agentSubAgent.service.ts,
// and placing a Sub-Agent under an Agent is in assignSubAgent.service.ts.
import { randomUUID } from "crypto";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { INHOUSE_MEMBER_EVENTS } from "../../../shared/logger/events/inhouseMember.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import { isUniqueConstraintError } from "../../../shared/utils/prismaErrors";
import { hashPassword } from "../../auth/utils/password";
import {
  INHOUSE_MEMBER_INCLUDE,
  INHOUSE_ROLES,
} from "../constants/inhouseMember.constants";
import { inhouseMemberErrors } from "../errors/inhouseMember.errors";
import type {
  CreateInHouseMemberInput,
  CreateMemberOptions,
  InHouseMemberRole,
  InHouseMemberSummary,
  UpdateInHouseMemberInput,
} from "../types/inhouseMember.types";
import { toMemberSummary } from "../utils/memberSummary.mapper";
import { saveMemberUpdate } from "./saveMemberUpdate";

const MEMBER_LABEL: Record<InHouseMemberRole, string> = {
  AGENT: "Agent",
  SUB_AGENT: "Sub-Agent",
};

class InHouseMemberService {
  /**
   * Creates an Agent or a Sub-Agent (decided by `payload.role`) and, for a
   * Sub-Agent with a commission, its business rule — all in one transaction.
   * The new member must change the password on first login.
   */
  async createMember(
    payload: CreateInHouseMemberInput,
    options: CreateMemberOptions = {},
  ): Promise<InHouseMemberSummary> {
    const { requestId, createdById, assignedAgentId } = options;

    const id = randomUUID();
    const codePrefix = payload.role === "AGENT" ? "AGENT" : "SUBAGENT";
    const passwordHash = await hashPassword(payload.password);

    let member;
    try {
      member = await prisma.$transaction(async (tx) => {
        await tx.user.create({
          data: {
            id,
            displayCode: generateDisplayCode(id, codePrefix),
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
            // Only Sub-Agents can belong to an Agent.
            assignedAgentId:
              payload.role === "SUB_AGENT" ? (assignedAgentId ?? null) : null,
          },
        });

        if (
          payload.role === "SUB_AGENT" &&
          payload.commissionPerDonor !== undefined
        ) {
          await tx.subAgentBusinessRule.create({
            data: { subAgentId: id, commissionPerDonor: payload.commissionPerDonor },
          });
        }

        return tx.user.findUniqueOrThrow({
          where: { id },
          include: INHOUSE_MEMBER_INCLUDE,
        });
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        await logger.logFailed({
          module: "INHOUSE_MEMBER",
          event: INHOUSE_MEMBER_EVENTS.DUPLICATE_CONTACT,
          message: "Duplicate email or phone number",
          requestId,
          metadata: { email: payload.email, phoneNumber: payload.phoneNumber },
        });
        throw inhouseMemberErrors.contactAlreadyExists();
      }
      throw error;
    }

    await logger.logSuccess({
      module: "INHOUSE_MEMBER",
      event: INHOUSE_MEMBER_EVENTS.CREATE_MEMBER,
      message: `${MEMBER_LABEL[payload.role]} Created Successfully`,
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

    return toMemberSummary(member);
  }

  /** True if any account already uses this email / phone number. */
  async checkContactExists(
    email?: string,
    phoneNumber?: string,
  ): Promise<boolean> {
    const matches: Array<{ email?: string; phoneNumber?: string }> = [];
    if (email) matches.push({ email });
    if (phoneNumber) matches.push({ phoneNumber });
    if (matches.length === 0) return false;

    const user = await prisma.user.findFirst({
      where: { OR: matches },
      select: { id: true },
    });
    return user !== null;
  }

  /** Every Agent and Sub-Agent, or only one role when `role` is given. */
  async getAllMembers(role?: InHouseMemberRole): Promise<InHouseMemberSummary[]> {
    const members = await prisma.user.findMany({
      where: { role: role ?? { in: INHOUSE_ROLES } },
      orderBy: { createdAt: "desc" },
      include: INHOUSE_MEMBER_INCLUDE,
    });
    return members.map(toMemberSummary);
  }

  async getMemberById(id: string): Promise<InHouseMemberSummary | null> {
    const member = await prisma.user.findFirst({
      where: { id, role: { in: INHOUSE_ROLES } },
      include: INHOUSE_MEMBER_INCLUDE,
    });
    return member ? toMemberSummary(member) : null;
  }

  /** Can edit any Agent or Sub-Agent. */
  async updateMember(
    id: string,
    payload: UpdateInHouseMemberInput,
    requestId?: string,
  ): Promise<InHouseMemberSummary> {
    const existing = await prisma.user.findFirst({
      where: { id, role: { in: INHOUSE_ROLES } },
      select: { id: true, role: true },
    });
    if (!existing) throw inhouseMemberErrors.memberNotFound();

    return saveMemberUpdate(existing, payload, requestId);
  }
}

export const inhouseMemberService = new InHouseMemberService();