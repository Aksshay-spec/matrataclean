// src/components/bank/DonorAssignmentTable.tsx
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { DonorAssignment } from "@/types/bank";

const COLUMN_COUNT = 7;

interface DonorAssignmentTableProps {
  /** The donors on the current page. */
  donors: DonorAssignment[];
  loading: boolean;
  selectedIds: Set<string>;
  /** bank id -> bank name, to show which bank each donor belongs to. */
  bankNameById: Map<string, string>;
  onToggleOne: (donorId: string, checked: boolean) => void;
  onTogglePage: (checked: boolean) => void;
}

function MessageRow({ message }: { message: string }) {
  return (
    <TableRow>
      <TableCell
        colSpan={COLUMN_COUNT}
        className="py-10 text-center text-muted-foreground"
      >
        {message}
      </TableCell>
    </TableRow>
  );
}

/** Donors with a checkbox each, so several can be moved between banks at once. */
export function DonorAssignmentTable({
  donors,
  loading,
  selectedIds,
  bankNameById,
  onToggleOne,
  onTogglePage,
}: DonorAssignmentTableProps) {
  const allOnPageSelected =
    donors.length > 0 && donors.every((donor) => selectedIds.has(donor.id));

  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">
              <Checkbox
                checked={allOnPageSelected}
                onCheckedChange={(checked) => onTogglePage(checked === true)}
                aria-label="Select all on this page"
              />
            </TableHead>
            <TableHead>Code</TableHead>
            <TableHead>Name</TableHead>
            <TableHead className="hidden md:table-cell">Mobile</TableHead>
            <TableHead className="hidden md:table-cell">City</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Belongs To</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {loading ? (
            <MessageRow message="Loading…" />
          ) : donors.length === 0 ? (
            <MessageRow message="No donors found." />
          ) : (
            donors.map((donor) => (
              <TableRow key={donor.id}>
                <TableCell>
                  <Checkbox
                    checked={selectedIds.has(donor.id)}
                    onCheckedChange={(checked) =>
                      onToggleOne(donor.id, checked === true)
                    }
                    aria-label={`Select ${donor.fullName}`}
                  />
                </TableCell>
                <TableCell className="font-mono text-xs">
                  {donor.displayCode}
                </TableCell>
                <TableCell className="font-medium">{donor.fullName}</TableCell>
                <TableCell className="hidden md:table-cell">
                  {donor.mobileNumber ?? "—"}
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  {donor.city ?? "—"}
                </TableCell>
                <TableCell>
                  <Badge variant="outline">{donor.status}</Badge>
                </TableCell>
                <TableCell>
                  {donor.bankId
                    ? (bankNameById.get(donor.bankId) ?? "Other bank")
                    : "Matrata"}
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}