// server/modules/agent/types/agent.types.ts

export interface CreateAgentInput {
  name: string;
  email?: string;
  phoneNumber?: string;
  // Required — admin sets this explicitly at creation time, no auto-generation.
  password: string;
}

export type UpdateAgentInput = Partial<Omit<CreateAgentInput, "password">> & {
  isActive?: boolean;
};

// Shape returned to clients — passwordHash is always stripped.
export interface AgentSummary {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  role: "AGENT";
  isActive: boolean;
  mustResetPassword: boolean;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}