// src/components/center/CenterTableRow.tsx
import { Fragment } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, ChevronUp, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TableCell, TableRow } from "@/components/ui/table";
import { CenterDetailsPanel } from "@/components/center/CenterDetailsPanel";
import { CenterStatusBadge } from "@/components/center/CenterStatusBadge";
import { CenterStatusSelect } from "@/components/center/CenterStatusSelect";
import type { Center, CenterStatus } from "@/types/center";

interface CenterTableRowProps {
  center: Center;
  /** Number of columns in the table (for the details row to span). */
  columnCount: number;
  expanded: boolean;
  statusUpdating: boolean;
  onToggleDetails: () => void;
  onStatusChange: (status: CenterStatus) => void;
}

/** One center in the table, plus its expandable details row. */
export function CenterTableRow({
  center,
  columnCount,
  expanded,
  statusUpdating,
  onToggleDetails,
  onStatusChange,
}: CenterTableRowProps) {
  return (
    <Fragment>
      <TableRow>
        <TableCell className="font-mono text-xs">{center.displayCode}</TableCell>
        <TableCell className="font-medium">{center.centerName}</TableCell>
        <TableCell className="hidden md:table-cell">
          {center.doctorName ?? "—"}
        </TableCell>
        <TableCell className="hidden md:table-cell">
          {center.contactPerson ?? "—"}
        </TableCell>
        <TableCell className="hidden md:table-cell">
          {center.state ?? "—"}
        </TableCell>
        <TableCell className="hidden md:table-cell">
          {center.city ?? "—"}
        </TableCell>
        <TableCell>
          <CenterStatusBadge status={center.status} />
        </TableCell>
        <TableCell>
          <CenterStatusSelect
            status={center.status}
            updating={statusUpdating}
            onChange={onStatusChange}
          />
        </TableCell>
        <TableCell className="text-right">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="h-8 gap-1.5 text-xs"
          >
            <Link to={`/centers/edit/${center.id}`}>
              <Pencil className="h-3.5 w-3.5" />
              Edit
            </Link>
          </Button>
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
            <CenterDetailsPanel center={center} />
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  );
}