// src/lib/memberFilters.ts
import type { InHouseMember, InHouseMemberRole } from "@/types/inhouseMember";

export type MemberRoleFilter = "ALL" | InHouseMemberRole;

export const MEMBER_ROLE_FILTER_OPTIONS: {
  value: MemberRoleFilter;
  label: string;
}[] = [
  { value: "ALL", label: "All Roles" },
  { value: "AGENT", label: "Agent" },
  { value: "SUB_AGENT", label: "Sub-Agent" },
];

export function memberRoleLabel(role: InHouseMemberRole): string {
  return role === "AGENT" ? "Agent" : "Sub-Agent";
}

/** Filters by role, then by a free-text search over the main columns. */
export function filterMembers(
  members: InHouseMember[],
  search: string,
  role: MemberRoleFilter,
): InHouseMember[] {
  let result = members;

  if (role !== "ALL") {
    result = result.filter((member) => member.role === role);
  }

  const query = search.trim().toLowerCase();
  if (query) {
    result = result.filter(
      (member) =>
        member.name.toLowerCase().includes(query) ||
        member.displayCode?.toLowerCase().includes(query) ||
        member.email?.toLowerCase().includes(query) ||
        member.phoneNumber?.toLowerCase().includes(query),
    );
  }

  return result;
}

/** Search over the Sub-Agents offered for assignment. */
export function filterAssignableSubAgents<
  T extends {
    name: string;
    displayCode: string;
    phoneNumber: string | null;
    email: string | null;
  },
>(subAgents: T[], search: string): T[] {
  const query = search.trim().toLowerCase();
  if (!query) return subAgents;

  return subAgents.filter(
    (subAgent) =>
      subAgent.name.toLowerCase().includes(query) ||
      subAgent.displayCode.toLowerCase().includes(query) ||
      (subAgent.phoneNumber ?? "").includes(query) ||
      (subAgent.email ?? "").toLowerCase().includes(query),
  );
}