// src/components/member/MemberDetailsPanel.tsx
import { DetailField, DetailSection } from "@/components/DetailField";
import { formatDateTime, formatRupees } from "@/lib/format";
import { memberRoleLabel } from "@/lib/memberFilters";
import type { InHouseMember } from "@/types/inhouseMember";

interface MemberDetailsPanelProps {
  member: InHouseMember;
  /**
   * "admin": shows the role and which Agent a Sub-Agent belongs to.
   * "agent": the Agent's own Sub-Agents — those two would be redundant.
   */
  variant: "admin" | "agent";
}

/** The expanded details block under a row of the member table. */
export function MemberDetailsPanel({ member, variant }: MemberDetailsPanelProps) {
  const isAdminView = variant === "admin";

  return (
    <div className="space-y-6">
      <DetailSection
        title={isAdminView ? "Member Information" : "Sub-Agent Information"}
      >
        <DetailField label="Full Name" value={member.name} />
        <DetailField label="Display Code" value={member.displayCode} />
        {isAdminView && (
          <DetailField label="Role" value={memberRoleLabel(member.role)} />
        )}
        <DetailField label="Email" value={member.email} />
        <DetailField label="Mobile Number" value={member.phoneNumber} />
        <DetailField label="Address" value={member.address} />
        <DetailField label="State" value={member.state} />
        <DetailField label="City" value={member.city} />
      </DetailSection>

      {/* Commission and owning Agent only exist for Sub-Agents. */}
      {member.role === "SUB_AGENT" && (
        <DetailSection title="Business Rule">
          <DetailField
            label="Commission Per Donor"
            value={
              member.commissionPerDonor !== null
                ? formatRupees(member.commissionPerDonor)
                : null
            }
          />
          {isAdminView && (
            <DetailField
              label="Assigned Agent"
              value={member.assignedAgentName ?? "Unassigned"}
            />
          )}
        </DetailSection>
      )}

      <DetailSection title="Account Status">
        <DetailField label="Active" value={member.isActive} />
        <DetailField label="Must Reset Password" value={member.mustResetPassword} />
        <DetailField label="Last Login" value={formatDateTime(member.lastLoginAt)} />
        <DetailField label="Created" value={formatDateTime(member.createdAt)} />
        <DetailField label="Updated" value={formatDateTime(member.updatedAt)} />
      </DetailSection>
    </div>
  );
}