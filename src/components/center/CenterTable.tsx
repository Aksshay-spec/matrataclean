// src/components/center/CenterTable.tsx
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CenterTableRow } from "@/components/center/CenterTableRow";
import type { Center, CenterStatus } from "@/types/center";

/** Code, Name, Doctor, Contact, State, City, Status, Update Status, Edit, Details. */
const COLUMN_COUNT = 10;

interface CenterTableProps {
  centers: Center[];
  loading: boolean;
  expandedId: string | null;
  updatingId: string | null;
  onToggleDetails: (centerId: string) => void;
  onStatusChange: (centerId: string, status: CenterStatus) => void;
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

export function CenterTable({
  centers,
  loading,
  expandedId,
  updatingId,
  onToggleDetails,
  onStatusChange,
}: CenterTableProps) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Center Name</TableHead>
            <TableHead className="hidden md:table-cell">Doctor</TableHead>
            <TableHead className="hidden md:table-cell">Contact</TableHead>
            <TableHead className="hidden md:table-cell">State</TableHead>
            <TableHead className="hidden md:table-cell">City</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Update Status</TableHead>
            <TableHead className="text-right">Edit</TableHead>
            <TableHead className="text-right">Details</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {loading ? (
            <MessageRow message="Loading…" />
          ) : centers.length === 0 ? (
            <MessageRow message="No centers found." />
          ) : (
            centers.map((center) => (
              <CenterTableRow
                key={center.id}
                center={center}
                columnCount={COLUMN_COUNT}
                expanded={expandedId === center.id}
                statusUpdating={updatingId === center.id}
                onToggleDetails={() => onToggleDetails(center.id)}
                onStatusChange={(status) => onStatusChange(center.id, status)}
              />
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}