// src/components/member/AssignedSubAgentsCard.tsx
//
// Read-only list of the Sub-Agents that already belong to an Agent. They are
// permanent, so there is nothing to select or change here.
import { UserRound } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatLocation } from "@/lib/format";
import type { AssignableSubAgent } from "@/types/assignSubAgent";

export function AssignedSubAgentsCard({
  subAgents,
}: {
  subAgents: AssignableSubAgent[];
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">Already Assigned</CardTitle>
        <Badge variant="secondary">
          {subAgents.length} sub-agent{subAgents.length === 1 ? "" : "s"}
        </Badge>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sub-Agent</TableHead>
                <TableHead>Assigned Agent</TableHead>
                <TableHead className="hidden md:table-cell">Mobile</TableHead>
                <TableHead className="hidden md:table-cell">Location</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {subAgents.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={4}
                    className="py-10 text-center text-muted-foreground"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <UserRound className="h-6 w-6 text-muted-foreground" />
                      No sub-agents have been assigned to an agent yet.
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                subAgents.map((subAgent) => (
                  <TableRow key={subAgent.id}>
                    <TableCell className="text-sm">
                      {subAgent.name}
                      <div className="font-mono text-xs text-muted-foreground">
                        {subAgent.displayCode}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {subAgent.assignedAgentName}
                      <div className="font-mono text-xs text-muted-foreground">
                        {subAgent.assignedAgentDisplayCode}
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-xs md:table-cell">
                      {subAgent.phoneNumber ?? "—"}
                    </TableCell>
                    <TableCell className="hidden text-xs md:table-cell">
                      {formatLocation(subAgent.city, subAgent.state)}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}