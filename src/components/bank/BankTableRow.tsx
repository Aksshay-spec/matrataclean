// src/components/bank/BankTableRow.tsx
import { Fragment } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronUp, Pencil, Trash2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableCell, TableRow } from "@/components/ui/table";
import { BankDetailsPanel } from "@/components/bank/BankDetailsPanel";
import type { Bank } from "@/types/bank";

const STATUS_OPTIONS = ["ACTIVE", "INACTIVE"] as const;

interface BankTableRowProps {
  bank: Bank;
  /** Number of columns in the table (for the details row to span). */
  columnCount: number;
  expanded: boolean;
  statusUpdating: boolean;
  onToggleDetails: () => void;
  onStatusChange: (isActive: boolean) => void;
  onDelete: () => void;
}

/** One bank in the table, plus its expandable details row. */
export function BankTableRow({
  bank,
  columnCount,
  expanded,
  statusUpdating,
  onToggleDetails,
  onStatusChange,
  onDelete,
}: BankTableRowProps) {
  return (
    <Fragment>
      <TableRow>
        <TableCell className="font-mono text-xs">{bank.displayCode}</TableCell>
        <TableCell className="font-medium">{bank.name}</TableCell>
        <TableCell className="hidden md:table-cell">
          {bank.email ?? "—"}
        </TableCell>
        <TableCell className="hidden md:table-cell">
          {bank.phoneNumber ?? "—"}
        </TableCell>
        <TableCell className="hidden lg:table-cell">
          {bank.city ?? "—"}
        </TableCell>
        <TableCell>
          <Badge variant={bank.isActive ? "default" : "outline"}>
            {bank.isActive ? "ACTIVE" : "INACTIVE"}
          </Badge>
        </TableCell>
        <TableCell>
          <Select
            value={bank.isActive ? "ACTIVE" : "INACTIVE"}
            disabled={statusUpdating}
            onValueChange={(status) => {
              const nextIsActive = status === "ACTIVE";
              if (nextIsActive !== bank.isActive) onStatusChange(nextIsActive);
            }}
          >
            <SelectTrigger className="h-8 w-[130px] text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((status) => (
                <SelectItem key={status} value={status} className="text-xs">
                  {status}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </TableCell>
        <TableCell className="text-right">
          <div className="flex items-center justify-end gap-1">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={onToggleDetails}
            >
              Details
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              title="Manage donors"
            >
              <Link
                to={`/banks/${bank.id}/donors`}
                aria-label="Manage donors"
              >
                <Users className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="icon"
              className="h-8 w-8"
            >
              <Link to={`/banks/edit/${bank.id}`} aria-label="Edit bank">
                <Pencil className="h-4 w-4" />
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-destructive hover:text-destructive"
              aria-label="Delete bank"
              onClick={onDelete}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </TableCell>
      </TableRow>

      {expanded && (
        <TableRow className="bg-muted/30 hover:bg-muted/40">
          <TableCell colSpan={columnCount} className="px-6 py-5">
            <BankDetailsPanel bank={bank} />
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  );
}