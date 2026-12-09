// src/pages/AdminAssignSubAgentToAgent.tsx
//
// Admin-only page: permanently place an existing, unassigned Sub-Agent under
// an Agent. Once assigned, a Sub-Agent can never be moved to a different Agent
// (the server enforces it), so this page only offers the Agent picker for
// Sub-Agents that are still unassigned and shows the rest as a read-only list.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { AgentPicker } from "@/components/member/AgentPicker";
import { AssignedSubAgentsCard } from "@/components/member/AssignedSubAgentsCard";
import { UnassignedSubAgentsTable } from "@/components/member/UnassignedSubAgentsTable";
import { useSubAgentAssignment } from "@/hooks/useSubAgentAssignment";
import { filterAssignableSubAgents } from "@/lib/memberFilters";

export default function AdminAssignSubAgentToAgent() {
  const { agents, unassigned, assigned, loading, assigning, assign } =
    useSubAgentAssignment();

  const [search, setSearch] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState<string | undefined>();
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const filteredUnassigned = useMemo(
    () => filterAssignableSubAgents(unassigned, search),
    [unassigned, search],
  );

  const toggleOne = (subAgentId: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(subAgentId);
      else next.delete(subAgentId);
      return next;
    });
  };

  // "Select all" only touches the rows currently shown (after the search).
  const toggleAll = (checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      filteredUnassigned.forEach((subAgent) =>
        checked ? next.add(subAgent.id) : next.delete(subAgent.id),
      );
      return next;
    });
  };

  const handleAssign = async () => {
    if (!selectedAgentId || selectedIds.size === 0) return;
    await assign(Array.from(selectedIds), selectedAgentId);
    setSelectedIds(new Set());
  };

  const emptyMessage =
    unassigned.length === 0
      ? "Every sub-agent has already been assigned to an agent."
      : "No unassigned sub-agents match this search.";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Assign Sub-Agents
        </h1>
        <p className="text-sm text-muted-foreground">
          Place an unassigned Sub-Agent permanently under an Agent. Once
          assigned, a Sub-Agent cannot be moved to a different Agent.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Unassigned Sub-Agents</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search sub-agents…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-8 w-[220px] pl-9"
              />
            </div>
            <AgentPicker
              agents={agents}
              value={selectedAgentId}
              onChange={setSelectedAgentId}
            />
          </div>
        </CardHeader>

        <CardContent>
          <UnassignedSubAgentsTable
            subAgents={filteredUnassigned}
            loading={loading}
            emptyMessage={emptyMessage}
            selectedIds={selectedIds}
            onToggleOne={toggleOne}
            onToggleAll={toggleAll}
          />

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {selectedIds.size} sub-agent{selectedIds.size === 1 ? "" : "s"}{" "}
              selected
            </p>
            <Button
              disabled={selectedIds.size === 0 || !selectedAgentId || assigning}
              onClick={handleAssign}
              className="gap-1.5 bg-primary text-black hover:text-white"
            >
              {assigning ? "Assigning…" : "Assign to Selected Agent"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <AssignedSubAgentsCard subAgents={assigned} />

      <div className="flex justify-start">
        <Button asChild variant="outline">
          <Link to="/inhouse-members">Back to Members</Link>
        </Button>
      </div>
    </div>
  );
}