// server/modules/inhouse-member/types/assignSubAgent.types.ts
//
// Types for the Admin-only "assign an existing Sub-Agent to an Agent" feature.
import type { InHouseMemberSummary } from "./inhouseMember.types";

export interface AssignSubAgentInput {
  subAgentId: string;
  agentId: string;
}

/** One row in the "pick an Agent" list on the Assign Sub-Agents page. */
export interface AssignableAgentSummary {
  id: string;
  displayCode: string;
  name: string;
  phoneNumber: string | null;
  email: string | null;
  isActive: boolean;
  /** Sub-Agents already placed under this Agent (helps balance the workload). */
  assignedSubAgentCount: number;
}

/** One row in the Sub-Agent table on the Assign Sub-Agents page. */
export interface AssignableSubAgentSummary {
  id: string;
  displayCode: string;
  name: string;
  phoneNumber: string | null;
  email: string | null;
  state: string | null;
  city: string | null;
  isActive: boolean;
  createdAt: Date;
  /**
   * Null = unassigned and available to pick. Non-null = permanently placed
   * under that Agent (never changed once set). The page offers only the
   * unassigned ones for assignment.
   */
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  assignedAgentDisplayCode: string | null;
}

/** Result of an assignment. `alreadyAssigned` = it was a repeat of the same one. */
export type AssignSubAgentResult = InHouseMemberSummary & {
  alreadyAssigned: boolean;
};