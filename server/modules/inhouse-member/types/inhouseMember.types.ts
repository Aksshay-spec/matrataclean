// server/modules/inhouse-member/types/inhouseMember.types.ts
import type { Prisma, User } from "@prisma/client";

export type InHouseMemberRole = "AGENT" | "SUB_AGENT";

export interface CreateInHouseMemberInput {
  role: InHouseMemberRole;
  name: string;
  email?: string;
  phoneNumber?: string;
  address: string;
  state: string;
  city: string;
  password: string;
  commissionPerDonor?: number;
}

/** What an Agent sends to create a Sub-Agent — the role is always SUB_AGENT. */
export type CreateSubAgentByAgentInput = Omit<
  CreateInHouseMemberInput,
  "role"
>;

export type UpdateInHouseMemberInput = Partial<
  Omit<CreateInHouseMemberInput, "password" | "role">
> & {
  isActive?: boolean;
};

/** Who created the account, and (Sub-Agents only) which Agent owns it. */
export interface CreateMemberOptions {
  requestId?: string;
  /** The Admin — or the Agent, for a Sub-Agent an Agent creates. */
  createdById?: string;
  /**
   * Only meaningful for SUB_AGENT. An Agent creating a Sub-Agent owns it from
   * the start; a Sub-Agent an Admin creates stays unassigned until it is
   * placed under an Agent on the Assign Sub-Agents page.
   */
  assignedAgentId?: string;
}

/**
 * A member as sent to clients: the User row without the password hash, plus
 * the Sub-Agent's commission and the name of the Agent it belongs to.
 * (`assignedAgentId` is null for Agents and for unassigned Sub-Agents.)
 */
export type InHouseMemberSummary = Omit<User, "passwordHash"> & {
  commissionPerDonor: Prisma.Decimal | null;
  assignedAgentName: string | null;
};