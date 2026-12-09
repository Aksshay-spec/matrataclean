// src/types/inhouseMember.ts

/** The two kinds of in-house account. */
export type InHouseMemberRole = "AGENT" | "SUB_AGENT";

/** An Agent or Sub-Agent, as used by the admin and agent screens. */
export type InHouseMember = {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  address: string | null;
  state: string | null;
  city: string | null;
  role: InHouseMemberRole;
  isActive: boolean;
  mustResetPassword: boolean;
  /** Sub-Agents only. */
  commissionPerDonor: number | null;
  /**
   * Sub-Agents only. Null = not placed under an Agent yet (possible only for
   * Sub-Agents an Admin created directly; an Agent's own Sub-Agents are
   * assigned to that Agent automatically). Assign one from the "Assign
   * Sub-Agents" page.
   */
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Fields sent when adding a member. */
export type CreateMemberInput = {
  /** Left out when an Agent adds a Sub-Agent — that is always a SUB_AGENT. */
  role?: InHouseMemberRole;
  name: string;
  email?: string;
  phoneNumber?: string;
  address: string;
  state: string;
  city: string;
  password: string;
  /** Optional, and only used for Sub-Agents. */
  commissionPerDonor?: number;
};