// server/modules/sub-agent/types/subAgent.types.ts

export interface CreateSubAgentInput {
  name: string;
  email?: string;
  phoneNumber?: string;
  address: string;
  state: string;
  city: string;
  // Required — admin sets this explicitly at creation time, no auto-generation.
  password: string;
  commissionPerDonor: number;
}

export type UpdateSubAgentInput = Partial<
  Omit<CreateSubAgentInput, "password">
> & {
  isActive?: boolean;
};

// Shape returned to clients — passwordHash is always stripped.
export interface SubAgentSummary {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  address: string | null;
  state: string | null;
  city: string | null;
  role: "SUB_AGENT";
  isActive: boolean;
  mustResetPassword: boolean;
  commissionPerDonor: number | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}