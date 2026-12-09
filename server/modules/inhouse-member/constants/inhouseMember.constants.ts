// server/modules/inhouse-member/constants/inhouseMember.constants.ts
import type { InHouseMemberRole } from "../types/inhouseMember.types";

/** The two roles this module manages. */
export const INHOUSE_ROLES: InHouseMemberRole[] = ["AGENT", "SUB_AGENT"];

/**
 * Relations loaded with every member:
 *  - subAgentBusinessRule -> the Sub-Agent's commission per donor
 *  - assignedAgent        -> the Agent a Sub-Agent belongs to (name + code), so
 *                            lists can show "Assigned to: <Agent>" without a
 *                            second query.
 */
export const INHOUSE_MEMBER_INCLUDE = {
  subAgentBusinessRule: true,
  assignedAgent: { select: { id: true, name: true, displayCode: true } },
} as const;