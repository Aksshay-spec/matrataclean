// server/modules/inhouse-member/types/inhouseMember.types.ts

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

// Payload an Agent sends — role is never client-supplied here, it's
// forced to SUB_AGENT by the controller.
export type CreateSubAgentByAgentInput = Omit<
  CreateInHouseMemberInput,
  "role"
>;

export type UpdateInHouseMemberInput = Partial<
  Omit<CreateInHouseMemberInput, "password" | "role">
> & {
  isActive?: boolean;
};

// Shape returned to clients — passwordHash is always stripped.
export interface InHouseMemberSummary {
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
  commissionPerDonor: number | null;
  createdById: string | null;
  // NEW — only meaningful for role === "SUB_AGENT". Null means this
  // Sub-Agent hasn't been placed under an Agent yet (only possible for
  // Sub-Agents an Admin created directly — every Sub-Agent an Agent
  // creates themselves is auto-assigned to that Agent). See
  // assignedAgentId's comment on the User model in schema.prisma.
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}