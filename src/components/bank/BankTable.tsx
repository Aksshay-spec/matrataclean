// src/components/bank/BankTable.tsx
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { BankTableRow } from "@/components/bank/BankTableRow";
import type { Bank } from "@/types/bank";

/** Code, Name, Email, Mobile, City, Status, Update Status, Actions. */
const COLUMN_COUNT = 8;

interface BankTableProps {
  banks: Bank[];
  loading: boolean;
  /** Shown when `banks` is empty. */
  emptyMessage: string;
  expandedId: string | null;
  updatingId: string | null;
  onToggleDetails: (bankId: string) => void;
  onStatusChange: (bank: Bank, isActive: boolean) => void;
  onDelete: (bank: Bank) => void;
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

export function BankTable({
  banks,
  loading,
  emptyMessage,
  expandedId,
  updatingId,
  onToggleDetails,
  onStatusChange,
  onDelete,
}: BankTableProps) {
  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Code</TableHead>
            <TableHead>Name</TableHead>
            <TableHead className="hidden md:table-cell">Email</TableHead>
            <TableHead className="hidden md:table-cell">Mobile</TableHead>
            <TableHead className="hidden lg:table-cell">City</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Update Status</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {loading ? (
            <MessageRow message="Loading…" />
          ) : banks.length === 0 ? (
            <MessageRow message={emptyMessage} />
          ) : (
            banks.map((bank) => (
              <BankTableRow
                key={bank.id}
                bank={bank}
                columnCount={COLUMN_COUNT}
                expanded={expandedId === bank.id}
                statusUpdating={updatingId === bank.id}
                onToggleDetails={() => onToggleDetails(bank.id)}
                onStatusChange={(isActive) => onStatusChange(bank, isActive)}
                onDelete={() => onDelete(bank)}
              />
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}