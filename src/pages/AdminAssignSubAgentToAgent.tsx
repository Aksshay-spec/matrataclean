// src/pages/AdminAssignSubAgentToAgent.tsx
//
// NEW — Admin-only page: permanently place an existing, unassigned
// Sub-Agent under an Agent. Once assigned, a Sub-Agent can never be
// reassigned to a different Agent (enforced server-side in
// assignSubAgent.service.ts) — this page reflects that by only ever
// offering the Agent picker for Sub-Agents that are still unassigned,
// and rendering already-assigned Sub-Agents as a read-only list.
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, UserRound } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  assignSubAgentService,
  type AssignableAgent,
  type AssignableSubAgent,
} from "@/services/assignSubAgentService";

function formatDateTime(v?: string | null): string {
  if (!v) return "—";
  const d = new Date(v);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function AdminAssignSubAgentToAgent() {
  const navigate = useNavigate();

  const [agents, setAgents] = useState<AssignableAgent[]>([]);
  const [subAgents, setSubAgents] = useState<AssignableSubAgent[]>([]);
  const [loading, setLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [selectedAgentId, setSelectedAgentId] = useState<string | undefined>(
    undefined,
  );
  const [selectedSubAgentIds, setSelectedSubAgentIds] = useState<Set<string>>(
    new Set(),
  );
  const [assigning, setAssigning] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [agentList, subAgentList] = await Promise.all([
        assignSubAgentService.listAgents(),
        assignSubAgentService.listSubAgents(),
      ]);
      setAgents(agentList);
      setSubAgents(subAgentList);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to load agents / sub-agents",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const unassigned = useMemo(
    () => subAgents.filter((sa) => !sa.assignedAgentId),
    [subAgents],
  );
  const assigned = useMemo(
    () => subAgents.filter((sa) => !!sa.assignedAgentId),
    [subAgents],
  );

  const filteredUnassigned = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return unassigned;
    return unassigned.filter(
      (sa) =>
        sa.name.toLowerCase().includes(q) ||
        sa.displayCode.toLowerCase().includes(q) ||
        (sa.phoneNumber ?? "").includes(q) ||
        (sa.email ?? "").toLowerCase().includes(q),
    );
  }, [unassigned, search]);

  const toggleSelect = (id: string, checked: boolean) => {
    setSelectedSubAgentIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const allSelected =
    filteredUnassigned.length > 0 &&
    filteredUnassigned.every((sa) => selectedSubAgentIds.has(sa.id));

  const toggleSelectAll = (checked: boolean) => {
    setSelectedSubAgentIds((prev) => {
      const next = new Set(prev);
      for (const sa of filteredUnassigned) {
        if (checked) next.add(sa.id);
        else next.delete(sa.id);
      }
      return next;
    });
  };

  const handleAssign = async () => {
    if (!selectedAgentId || selectedSubAgentIds.size === 0) return;
    setAssigning(true);
    try {
      const ids = Array.from(selectedSubAgentIds);
      // One request per Sub-Agent — there's no bulk-assign endpoint
      // since each assignment is its own permanent, auditable decision
      // (and each can independently fail, e.g. if the list is stale and
      // someone else already claimed one).
      const results = await Promise.allSettled(
        ids.map((id) => assignSubAgentService.assign(id, selectedAgentId)),
      );

      const succeeded = results.filter((r) => r.status === "fulfilled").length;
      const failed = results.length - succeeded;

      if (succeeded > 0) {
        toast.success(
          `${succeeded} sub-agent${succeeded === 1 ? "" : "s"} assigned successfully.`,
        );
      }
      if (failed > 0) {
        toast.error(
          `${failed} sub-agent${failed === 1 ? "" : "s"} could not be assigned (already taken by someone else — refresh and try again).`,
        );
      }

      setSelectedSubAgentIds(new Set());
      await loadData();
    } finally {
      setAssigning(false);
    }
  };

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
            <Select value={selectedAgentId} onValueChange={setSelectedAgentId}>
              <SelectTrigger className="h-8 w-[220px]">
                <SelectValue placeholder="Choose an agent…" />
              </SelectTrigger>
              <SelectContent>
                {agents.length === 0 ? (
                  <div className="px-2 py-1.5 text-xs text-muted-foreground">
                    No agents found. Create one first.
                  </div>
                ) : (
                  agents.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name} · {a.assignedSubAgentCount} sub-agent
                      {a.assignedSubAgentCount === 1 ? "" : "s"}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox
                      checked={allSelected}
                      onCheckedChange={(v) => toggleSelectAll(!!v)}
                      aria-label="Select all unassigned sub-agents"
                    />
                  </TableHead>
                  <TableHead>Sub-Agent</TableHead>
                  <TableHead className="hidden md:table-cell">
                    Mobile
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    Location
                  </TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="py-10 text-center text-muted-foreground"
                    >
                      Loading…
                    </TableCell>
                  </TableRow>
                ) : filteredUnassigned.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="py-10 text-center text-muted-foreground"
                    >
                      {unassigned.length === 0
                        ? "Every sub-agent has already been assigned to an agent."
                        : "No unassigned sub-agents match this search."}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUnassigned.map((sa) => {
                    const selected = selectedSubAgentIds.has(sa.id);
                    return (
                      <TableRow
                        key={sa.id}
                        className={`cursor-pointer ${selected ? "bg-muted/60" : ""}`}
                        onClick={() => toggleSelect(sa.id, !selected)}
                      >
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Checkbox
                            checked={selected}
                            onCheckedChange={(v) => toggleSelect(sa.id, !!v)}
                            aria-label={`Select ${sa.name}`}
                          />
                        </TableCell>
                        <TableCell className="text-sm">
                          {sa.name}
                          <div className="font-mono text-xs text-muted-foreground">
                            {sa.displayCode}
                          </div>
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-xs">
                          {sa.phoneNumber ?? "—"}
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-xs">
                          {[sa.city, sa.state].filter(Boolean).join(", ") ||
                            "—"}
                        </TableCell>
                        <TableCell className="text-xs">
                          {formatDateTime(sa.createdAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {selectedSubAgentIds.size} sub-agent
              {selectedSubAgentIds.size === 1 ? "" : "s"} selected
            </p>
            <Button
              disabled={
                selectedSubAgentIds.size === 0 || !selectedAgentId || assigning
              }
              onClick={handleAssign}
              className="bg-primary text-black hover:text-white gap-1.5"
            >
              {assigning
                ? "Assigning…"
                : `Assign to Selected Agent`}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Already Assigned</CardTitle>
          <Badge variant="secondary">
            {assigned.length} sub-agent{assigned.length === 1 ? "" : "s"}
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Sub-Agent</TableHead>
                  <TableHead>Assigned Agent</TableHead>
                  <TableHead className="hidden md:table-cell">
                    Mobile
                  </TableHead>
                  <TableHead className="hidden md:table-cell">
                    Location
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assigned.length === 0 ? (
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
                  assigned.map((sa) => (
                    <TableRow key={sa.id}>
                      <TableCell className="text-sm">
                        {sa.name}
                        <div className="font-mono text-xs text-muted-foreground">
                          {sa.displayCode}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {sa.assignedAgentName}
                        <div className="font-mono text-xs text-muted-foreground">
                          {sa.assignedAgentDisplayCode}
                        </div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-xs">
                        {sa.phoneNumber ?? "—"}
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-xs">
                        {[sa.city, sa.state].filter(Boolean).join(", ") || "—"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-start">
        <Button variant="outline" onClick={() => navigate("/inhouse-members")}>
          Back to Members
        </Button>
      </div>
    </div>
  );
}