// src/components/member/UnassignedSubAgentsTable.tsx
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime, formatLocation } from "@/lib/format";
import type { AssignableSubAgent } from "@/types/assignSubAgent";

const COLUMN_COUNT = 5;

interface UnassignedSubAgentsTableProps {
  /** The Sub-Agents to show (already filtered by the search). */
  subAgents: AssignableSubAgent[];
  loading: boolean;
  /** Shown when `subAgents` is empty. */
  emptyMessage: string;
  selectedIds: Set<string>;
  onToggleOne: (subAgentId: string, checked: boolean) => void;
  onToggleAll: (checked: boolean) => void;
}

/** Sub-Agents that are still free to be placed under an Agent, with checkboxes. */
export function UnassignedSubAgentsTable({
  subAgents,
  loading,
  emptyMessage,
  selectedIds,
  onToggleOne,
  onToggleAll,
}: UnassignedSubAgentsTableProps) {
  const allSelected =
    subAgents.length > 0 && subAgents.every((s) => selectedIds.has(s.id));

  return (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">
              <Checkbox
                checked={allSelected}
                onCheckedChange={(checked) => onToggleAll(checked === true)}
                aria-label="Select all unassigned sub-agents"
              />
            </TableHead>
            <TableHead>Sub-Agent</TableHead>
            <TableHead className="hidden md:table-cell">Mobile</TableHead>
            <TableHead className="hidden md:table-cell">Location</TableHead>
            <TableHead>Created</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {loading || subAgents.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={COLUMN_COUNT}
                className="py-10 text-center text-muted-foreground"
              >
                {loading ? "Loading…" : emptyMessage}
              </TableCell>
            </TableRow>
          ) : (
            subAgents.map((subAgent) => {
              const selected = selectedIds.has(subAgent.id);
              return (
                <TableRow
                  key={subAgent.id}
                  className={`cursor-pointer ${selected ? "bg-muted/60" : ""}`}
                  onClick={() => onToggleOne(subAgent.id, !selected)}
                >
                  <TableCell onClick={(event) => event.stopPropagation()}>
                    <Checkbox
                      checked={selected}
                      onCheckedChange={(checked) =>
                        onToggleOne(subAgent.id, checked === true)
                      }
                      aria-label={`Select ${subAgent.name}`}
                    />
                  </TableCell>
                  <TableCell className="text-sm">
                    {subAgent.name}
                    <div className="font-mono text-xs text-muted-foreground">
                      {subAgent.displayCode}
                    </div>
                  </TableCell>
                  <TableCell className="hidden text-xs md:table-cell">
                    {subAgent.phoneNumber ?? "—"}
                  </TableCell>
                  <TableCell className="hidden text-xs md:table-cell">
                    {formatLocation(subAgent.city, subAgent.state)}
                  </TableCell>
                  <TableCell className="text-xs">
                    {formatDateTime(subAgent.createdAt, { withTime: false })}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}