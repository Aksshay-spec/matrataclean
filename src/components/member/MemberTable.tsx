// src/components/member/MemberTable.tsx
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MemberTableRow } from "@/components/member/MemberTableRow";
import type { InHouseMember } from "@/types/inhouseMember";

interface MemberTableProps {
  members: InHouseMember[];
  variant: "admin" | "agent";
  loading: boolean;
  /** Shown when `members` is empty. */
  emptyMessage: string;
  expandedId: string | null;
  updatingId: string | null;
  onToggleDetails: (memberId: string) => void;
  onStatusChange: (memberId: string, isActive: boolean) => void;
}

function MessageRow({
  message,
  columnCount,
}: {
  message: string;
  columnCount: number;
}) {
  return (
    <TableRow>
      <TableCell
        colSpan={columnCount}
        className="py-10 text-center text-muted-foreground"
      >
        {message}
      </TableCell>
    </TableRow>
  );
}

export function MemberTable({
  members,
  variant,
  loading,
  emptyMessage,
  expandedId,
  updatingId,
  onToggleDetails,
  onStatusChange,
}: MemberTableProps) {
  // Code, Name, [Role], Email, Mobile, Status, Update Status, Details.
  // (The admin list has the extra Role column.)
  const columnCount = variant === "admin" ? 8 : 7;

  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Name</TableHead>
            {variant === "admin" && <TableHead>Role</TableHead>}
            <TableHead className="hidden md:table-cell">Email</TableHead>
            <TableHead className="hidden md:table-cell">Mobile</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Update Status</TableHead>
            <TableHead className="text-right">Details</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {loading ? (
            <MessageRow message="Loading…" columnCount={columnCount} />
          ) : members.length === 0 ? (
            <MessageRow message={emptyMessage} columnCount={columnCount} />
          ) : (
            members.map((member) => (
              <MemberTableRow
                key={member.id}
                member={member}
                variant={variant}
                columnCount={columnCount}
                expanded={expandedId === member.id}
                statusUpdating={updatingId === member.id}
                onToggleDetails={() => onToggleDetails(member.id)}
                onStatusChange={(isActive) => onStatusChange(member.id, isActive)}
              />
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}