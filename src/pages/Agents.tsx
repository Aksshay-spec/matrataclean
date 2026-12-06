// src/pages/Agents.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronDown, ChevronUp, Plus, Search, UserRound } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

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

import { toast } from "sonner";

import { agentService, type Agent } from "@/services/agentService";

// ─── Detail field helpers ────────────────────────────────────────────────────

function val(v: any): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v);
}

function formatDateTime(v?: string | null): string {
  if (!v) return "—";
  const d = new Date(v);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface FieldProps {
  label: string;
  value: any;
}

function Field({ label, value }: FieldProps) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-sm">{val(value)}</span>
    </div>
  );
}

interface SectionProps {
  title: string;
  children: React.ReactNode;
}

function Section({ title, children }: SectionProps) {
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b pb-1">
        {title}
      </h4>
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
        {children}
      </div>
    </div>
  );
}

// ─── Status badge variant ────────────────────────────────────────────────────

function AgentStatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge variant={isActive ? "default" : "outline"}>
      {isActive ? "ACTIVE" : "INACTIVE"}
    </Badge>
  );
}

// ─── Status update dropdown ──────────────────────────────────────────────────

const AGENT_STATUS_OPTIONS = ["ACTIVE", "INACTIVE"] as const;

interface AgentStatusSelectProps {
  agentId: string;
  isActive: boolean;
  updating: boolean;
  onChange: (agentId: string, isActive: boolean) => void;
}

function AgentStatusSelect({
  agentId,
  isActive,
  updating,
  onChange,
}: AgentStatusSelectProps) {
  const value = isActive ? "ACTIVE" : "INACTIVE";

  return (
    <Select
      value={value}
      disabled={updating}
      onValueChange={(newStatus) => {
        const newIsActive = newStatus === "ACTIVE";
        if (newIsActive !== isActive) onChange(agentId, newIsActive);
      }}
    >
      <SelectTrigger className="h-8 w-[130px] text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {AGENT_STATUS_OPTIONS.map((s) => (
          <SelectItem key={s} value={s} className="text-xs">
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// ─── Expanded detail panel ───────────────────────────────────────────────────

interface AgentDetailPanelProps {
  agent: Agent;
  colSpan: number;
}

function AgentDetailPanel({ agent, colSpan }: AgentDetailPanelProps) {
  return (
    <TableRow className="bg-muted/30 hover:bg-muted/40">
      <TableCell colSpan={colSpan} className="px-6 py-5">
        <div className="space-y-6">
          {/* ── Agent Info ── */}
          <Section title="Agent Information">
            <Field label="Full Name" value={agent.name} />
            <Field label="Display Code" value={agent.displayCode} />
            <Field label="Email" value={agent.email} />
            <Field label="Mobile Number" value={agent.phoneNumber} />
            <Field label="Role" value={agent.role} />
          </Section>

          {/* ── Account Status ── */}
          <Section title="Account Status">
            <Field label="Active" value={agent.isActive} />
            <Field
              label="Must Reset Password"
              value={agent.mustResetPassword}
            />
            <Field
              label="Last Login"
              value={formatDateTime(agent.lastLoginAt)}
            />
            <Field label="Created" value={formatDateTime(agent.createdAt)} />
            <Field label="Updated" value={formatDateTime(agent.updatedAt)} />
          </Section>
        </div>
      </TableCell>
    </TableRow>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────

export default function Agents() {
  const navigate = useNavigate();

  const [allAgents, setAllAgents] = useState<Agent[]>([]);
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Track which agent's status is currently being updated
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    const loadAgents = async () => {
      setLoading(true);
      try {
        const data = await agentService.list();
        setAllAgents(data);
      } finally {
        setLoading(false);
      }
    };

    loadAgents();
  }, []);

  useEffect(() => {
    setPage(1);
    setExpandedId(null);
  }, [search]);

  // Handle status change from the dropdown
  const handleStatusChange = async (agentId: string, newIsActive: boolean) => {
    setUpdatingId(agentId);
    try {
      const updated = await agentService.updateStatus(agentId, newIsActive);
      setAllAgents((prev) =>
        prev.map((a) =>
          a.id === agentId
            ? { ...a, isActive: updated.isActive ?? newIsActive }
            : a,
        ),
      );
      toast.success(
        `Agent status updated to ${newIsActive ? "ACTIVE" : "INACTIVE"}.`,
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to update status";
      toast.error(msg);
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredAgents = useMemo(() => {
    if (!search.trim()) return allAgents;
    const q = search.toLowerCase();
    return allAgents.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.displayCode?.toLowerCase().includes(q) ||
        a.email?.toLowerCase().includes(q) ||
        a.phoneNumber?.toLowerCase().includes(q),
    );
  }, [allAgents, search]);

  const noResults = search.trim().length > 0 && filteredAgents.length === 0;

  const total = filteredAgents.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const paged = useMemo(
    () => filteredAgents.slice((page - 1) * pageSize, page * pageSize),
    [filteredAgents, page, pageSize],
  );

  const TOTAL_COLS = 6;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Agents
          </h1>
          <p className="text-sm text-muted-foreground">
            Search, filter and manage agent accounts.
          </p>
        </div>
        <Button
          className="bg-primary text-black hover:text-white"
          onClick={() => navigate("/agents/create")}
        >
          <Plus className="mr-1 h-4 w-4" />
          Add Agent
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Search</CardTitle>
        </CardHeader>

        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, mobile number…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        </CardContent>
      </Card>

      {noResults ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <UserRound className="h-6 w-6" />
            </div>

            <div>
              <p className="text-base font-semibold">No agents found</p>
              <p className="text-sm text-muted-foreground">
                No agent matching <span className="font-mono">"{search}"</span>{" "}
                exists yet.
              </p>
            </div>

            <Button onClick={() => navigate("/agents/new")}>
              <Plus className="mr-1 h-4 w-4" />
              Add Agent
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Agent List</CardTitle>
            <Badge variant="secondary">
              {total} result{total === 1 ? "" : "s"}
            </Badge>
          </CardHeader>

          <CardContent>
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead className="hidden md:table-cell">
                      Email
                    </TableHead>
                    <TableHead className="hidden md:table-cell">
                      Mobile
                    </TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Update Status</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={TOTAL_COLS}
                        className="py-10 text-center text-muted-foreground"
                      >
                        Loading…
                      </TableCell>
                    </TableRow>
                  ) : paged.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={TOTAL_COLS}
                        className="py-10 text-center text-muted-foreground"
                      >
                        No agents found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paged.map((a) => {
                      const isExpanded = expandedId === a.id;

                      return (
                        <React.Fragment key={a.id}>
                          <TableRow>
                            <TableCell className="font-mono text-xs">
                              {a.displayCode}
                            </TableCell>

                            <TableCell className="font-medium">
                              {a.name}
                            </TableCell>

                            <TableCell className="hidden md:table-cell">
                              {a.email ?? "—"}
                            </TableCell>

                            <TableCell className="hidden md:table-cell">
                              {a.phoneNumber ?? "—"}
                            </TableCell>

                            <TableCell>
                              <AgentStatusBadge isActive={a.isActive} />
                            </TableCell>

                            <TableCell>
                              <AgentStatusSelect
                                agentId={a.id}
                                isActive={a.isActive}
                                updating={updatingId === a.id}
                                onChange={handleStatusChange}
                              />
                            </TableCell>

                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 gap-1.5 text-xs"
                                onClick={() =>
                                  setExpandedId(isExpanded ? null : a.id)
                                }
                              >
                                View Details
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                )}
                              </Button>
                            </TableCell>
                          </TableRow>

                          {isExpanded && (
                            <AgentDetailPanel
                              key={`${a.id}-detail`}
                              agent={a}
                              colSpan={TOTAL_COLS}
                            />
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                Rows per page
                <Select
                  value={String(pageSize)}
                  onValueChange={(v) => {
                    setPageSize(Number(v));
                    setPage(1);
                  }}
                >
                  <SelectTrigger className="h-8 w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[5, 10, 20, 50].map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
