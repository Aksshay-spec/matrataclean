// src/components/member/MemberTableRow.tsx
import { Fragment } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { MemberDetailsPanel } from "@/components/member/MemberDetailsPanel";
import { MemberStatusSelect } from "@/components/member/MemberStatusSelect";
import { memberRoleLabel } from "@/lib/memberFilters";
import type { InHouseMember } from "@/types/inhouseMember";

interface MemberTableRowProps {
  member: InHouseMember;
  variant: "admin" | "agent";
  /** Number of columns in the table (for the details row to span). */
  columnCount: number;
  expanded: boolean;
  statusUpdating: boolean;
  onToggleDetails: () => void;
  onStatusChange: (isActive: boolean) => void;
}

/** One member in the table, plus its expandable details row. */
export function MemberTableRow({
  member,
  variant,
  columnCount,
  expanded,
  statusUpdating,
  onToggleDetails,
  onStatusChange,
}: MemberTableRowProps) {
  return (
    <Fragment>
      <TableRow>
        <TableCell className="font-mono text-xs">{member.displayCode}</TableCell>
        <TableCell className="font-medium">{member.name}</TableCell>

        {variant === "admin" && (
          <TableCell>
            <Badge variant={member.role === "AGENT" ? "secondary" : "outline"}>
              {memberRoleLabel(member.role)}
            </Badge>
          </TableCell>
        )}

        <TableCell className="hidden md:table-cell">
          {member.email ?? "—"}
        </TableCell>
        <TableCell className="hidden md:table-cell">
          {member.phoneNumber ?? "—"}
        </TableCell>
        <TableCell>
          <Badge variant={member.isActive ? "default" : "outline"}>
            {member.isActive ? "ACTIVE" : "INACTIVE"}
          </Badge>
        </TableCell>
        <TableCell>
          <MemberStatusSelect
            isActive={member.isActive}
            updating={statusUpdating}
            onChange={onStatusChange}
          />
        </TableCell>
        <TableCell className="text-right">
          <Button
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={onToggleDetails}
          >
            View Details
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </Button>
        </TableCell>
      </TableRow>

      {expanded && (
        <TableRow className="bg-muted/30 hover:bg-muted/40">
          <TableCell colSpan={columnCount} className="px-6 py-5">
            <MemberDetailsPanel member={member} variant={variant} />
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  );
}