// server/modules/inhouse-member/types/assignSubAgent.types.ts
//
// NEW — types for the Admin-only "assign an existing Sub-Agent to an
// Agent" feature. Kept in its own file (separate from
// inhouseMember.types.ts) per the requested module layout: this whole
// feature gets its own controller/service/route/types, all living
// inside the existing inhouse-member module.

export interface AssignSubAgentInput {
  subAgentId: string;
  agentId: string;
}

// One row in the "pick an Agent" dropdown on the Assign Sub-Agents page.
export interface AssignableAgentSummary {
  id: string;
  displayCode: string;
  name: string;
  phoneNumber: string | null;
  email: string | null;
  isActive: boolean;
  // How many Sub-Agents are already permanently assigned to this Agent
  // — shown next to their name so Admin can balance the workload while
  // assigning.
  assignedSubAgentCount: number;
}

// One row in the Sub-Agent picker/table on the Assign Sub-Agents page.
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
  // Null = unassigned and available to pick. Non-null = already
  // permanently placed under that Agent and locked — see
  // assignSubAgent.service.ts for why this is never changed once set.
  assignedAgentId: string | null;
  assignedAgentName: string | null;
  assignedAgentDisplayCode: string | null;
}

// CHANGED — the Assign Sub-Agents page must NEVER offer a Sub-Agent for
// assignment once it already has an Agent (this covers both: an Agent
// self-created Sub-Agent, which is auto-assigned at creation, and a
// Sub-Agent Admin already placed earlier). Previously this split was
// computed on the frontend (`subAgents.filter(sa => !sa.assignedAgentId)`)
// from one flat list — correct as long as every caller filters it, but
// nothing stopped an unfiltered render of the same list from showing an
// already-owned Sub-Agent as pickable. The split is now computed here,
// server-side, straight from the two mutually-exclusive DB queries in
// listSubAgentsForAssignment(), so the "assignable" set can never
// contain an already-assigned Sub-Agent no matter what the frontend
// does with it.
export interface SubAgentsForAssignmentResult {
  // Only Sub-Agents with assignedAgentId === null. This is the ONLY
  // list that should ever be rendered as selectable/assignable.
  unassigned: AssignableSubAgentSummary[];
  // Every Sub-Agent that already has an Agent — whether it got there by
  // self-assignment at creation (Agent-created) or by a prior Admin
  // assignment. Read-only / informational only.
  assigned: AssignableSubAgentSummary[];
}