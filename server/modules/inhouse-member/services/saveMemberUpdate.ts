// server/modules/inhouse-member/services/saveMemberUpdate.ts
//
// The one routine that saves an edit to an Agent / Sub-Agent. It is used by
// both the Admin update (inhouseMember.service.ts) and the Agent's update of
// their own Sub-Agent (agentSubAgent.service.ts) — each of them first checks
// that the caller is allowed to touch this member, then calls this.
import type { UserRole } from "@prisma/client";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { INHOUSE_MEMBER_EVENTS } from "../../../shared/logger/events/inhouseMember.events";
import { isUniqueConstraintError } from "../../../shared/utils/prismaErrors";
import { INHOUSE_MEMBER_INCLUDE } from "../constants/inhouseMember.constants";
import { inhouseMemberErrors } from "../errors/inhouseMember.errors";
import type { UpdateInHouseMemberInput } from "../types/inhouseMember.types";
import { toMemberSummary } from "../utils/memberSummary.mapper";

export async function saveMemberUpdate(
  existing: { id: string; role: UserRole },
  payload: UpdateInHouseMemberInput,
  requestId?: string,
) {
  // The commission lives in its own table and only exists for Sub-Agents.
  const { commissionPerDonor, ...userFields } = payload;

  let member;
  try {
    member = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.id },
        data: userFields,
      });

      if (existing.role === "SUB_AGENT" && commissionPerDonor !== undefined) {
        await tx.subAgentBusinessRule.upsert({
          where: { subAgentId: existing.id },
          update: { commissionPerDonor },
          create: { subAgentId: existing.id, commissionPerDonor },
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id: existing.id },
        include: INHOUSE_MEMBER_INCLUDE,
      });
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw inhouseMemberErrors.contactAlreadyExists();
    }
    throw error;
  }

  await logger.logAudit({
    module: "INHOUSE_MEMBER",
    event: INHOUSE_MEMBER_EVENTS.UPDATE_MEMBER,
    message: "In-House Member Updated",
    requestId,
    metadata: { memberId: member.id },
  });

  return toMemberSummary(member);
}