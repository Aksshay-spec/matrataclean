// server/modules/inhouse-member/utils/memberSummary.mapper.ts
import type { Prisma, User } from "@prisma/client";
import type { InHouseMemberSummary } from "../types/inhouseMember.types";

/** A User row loaded with `INHOUSE_MEMBER_INCLUDE`. */
type MemberRecord = User & {
  subAgentBusinessRule?: { commissionPerDonor: Prisma.Decimal | null } | null;
  assignedAgent?: { id: string; name: string; displayCode: string } | null;
};

/**
 * Turns a loaded member into what clients receive: no password hash, the
 * commission flattened onto the member, and the owning Agent's id + name.
 */
export function toMemberSummary(member: MemberRecord): InHouseMemberSummary {
  const { passwordHash, subAgentBusinessRule, assignedAgent, ...rest } =
    member;

  return {
    ...rest,
    commissionPerDonor: subAgentBusinessRule?.commissionPerDonor ?? null,
    assignedAgentId: assignedAgent?.id ?? member.assignedAgentId ?? null,
    assignedAgentName: assignedAgent?.name ?? null,
  };
}