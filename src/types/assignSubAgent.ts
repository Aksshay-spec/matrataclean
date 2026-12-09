// src/types/assignSubAgent.ts

/** An Agent that Sub-Agents can be placed under. */
export type AssignableAgent = {
  id: string;
  displayCode: string;
  name: string;
  phoneNumber: string | null;
  email: string | null;
  isActive: boolean;
  /** Sub-Agents already placed under this Agent. */
  assignedSubAgentCount: number;
};

/** A Sub-Agent, with the Agent it belongs to (if any). */
export type AssignableSubAgent = {
  id: string;
  displayCode: string;
  name: string;
  phoneNumber: string | null;
  email: string | null;
  state: string | null;
  city: string | null;
  isActive: boolean;
  createdAt: string;
  /**
   * Null = unassigned and available to pick an Agent for. Non-null = already
   * permanently placed under that Agent and locked.
   */
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  assignedAgentDisplayCode: string | null;
};