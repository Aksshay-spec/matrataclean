// src/pages/InHouseMember.tsx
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

import {
  inHouseMemberService,
  type InHouseMember,
  type InHouseMemberRole,
} from "@/services/InHouseCreateMemberService";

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

function roleLabel(role: InHouseMemberRole): string {
  return role === "AGENT" ? "Agent" : "Sub-Agent";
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

// ─── Status / Role badges ────────────────────────────────────────────────────

function MemberStatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge variant={isActive ? "default" : "outline"}>
      {isActive ? "ACTIVE" : "INACTIVE"}
    </Badge>
  );
}

function MemberRoleBadge({ role }: { role: InHouseMemberRole }) {
  return (
    <Badge variant={role === "AGENT" ? "secondary" : "outline"}>
      {roleLabel(role)}
    </Badge>
  );
}

// ─── Status update dropdown ──────────────────────────────────────────────────

const MEMBER_STATUS_OPTIONS = ["ACTIVE", "INACTIVE"] as const;

interface MemberStatusSelectProps {
  memberId: string;
  isActive: boolean;
  updating: boolean;
  onChange: (memberId: string, isActive: boolean) => void;
}

function MemberStatusSelect({
  memberId,
  isActive,
  updating,
  onChange,
}: MemberStatusSelectProps) {
  const value = isActive ? "ACTIVE" : "INACTIVE";

  return (
    <Select
      value={value}
      disabled={updating}
      onValueChange={(newStatus) => {
        const newIsActive = newStatus === "ACTIVE";
        if (newIsActive !== isActive) onChange(memberId, newIsActive);
      }}
    >
      <SelectTrigger className="h-8 w-[130px] text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {MEMBER_STATUS_OPTIONS.map((s) => (
          <SelectItem key={s} value={s} className="text-xs">
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// ─── Role filter dropdown ────────────────────────────────────────────────────

const ROLE_FILTER_OPTIONS: { value: "ALL" | InHouseMemberRole; label: string }[] =
  [
    { value: "ALL", label: "All Roles" },
    { value: "AGENT", label: "Agent" },
    { value: "SUB_AGENT", label: "Sub-Agent" },
  ];

// ─── Expanded detail panel ───────────────────────────────────────────────────

interface MemberDetailPanelProps {
  member: InHouseMember;
  colSpan: number;
}

function MemberDetailPanel({ member, colSpan }: MemberDetailPanelProps) {
  return (
    <TableRow className="bg-muted/30 hover:bg-muted/40">
      <TableCell colSpan={colSpan} className="px-6 py-5">
        <div className="space-y-6">
          {/* ── Member Info ── */}
          <Section title="Member Information">
            <Field label="Full Name" value={member.name} />
            <Field label="Display Code" value={member.displayCode} />
            <Field label="Role" value={roleLabel(member.role)} />
            <Field label="Email" value={member.email} />
            <Field label="Mobile Number" value={member.phoneNumber} />
            <Field label="Address" value={member.address} />
            <Field label="State" value={member.state} />
            <Field label="City" value={member.city} />
          </Section>

          {/* ── Business Rule — only meaningful for Sub-Agents ── */}
          {member.role === "SUB_AGENT" && (
            <Section title="Business Rule">
              <Field
                label="Commission Per Donor"
                value={
                  member.commissionPerDonor !== null
                    ? `₹${member.commissionPerDonor.toFixed(2)}`
                    : null
                }
              />
              {/* NEW — surfaces the assignedAgentId relationship set
                  either automatically (Agent creates their own
                  Sub-Agent) or via the Assign Sub-Agents page. */}
              <Field
                label="Assigned Agent"
                value={member.assignedAgentName ?? "Unassigned"}
              />
            </Section>
          )}

          {/* ── Account Status ── */}
          <Section title="Account Status">
            <Field label="Active" value={member.isActive} />
            <Field
              label="Must Reset Password"
              value={member.mustResetPassword}
            />
            <Field label="Last Login" value={formatDateTime(member.lastLoginAt)} />
            <Field label="Created" value={formatDateTime(member.createdAt)} />
            <Field label="Updated" value={formatDateTime(member.updatedAt)} />
          </Section>
        </div>
      </TableCell>
    </TableRow>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────

export default function InHouseMemberPage() {
  const navigate = useNavigate();

  const [allMembers, setAllMembers] = useState<InHouseMember[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | InHouseMemberRole>("ALL");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Track which member's status is currently being updated
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    const loadMembers = async () => {
      setLoading(true);
      try {
        const data = await inHouseMemberService.list();
        setAllMembers(data);
      } finally {
        setLoading(false);
      }
    };

    loadMembers();
  }, []);

  useEffect(() => {
    setPage(1);
    setExpandedId(null);
  }, [search, roleFilter]);

  // Handle status change from the dropdown
  const handleStatusChange = async (memberId: string, newIsActive: boolean) => {
    setUpdatingId(memberId);
    try {
      const updated = await inHouseMemberService.updateStatus(
        memberId,
        newIsActive,
      );
      setAllMembers((prev) =>
        prev.map((m) =>
          m.id === memberId
            ? { ...m, isActive: updated.isActive ?? newIsActive }
            : m,
        ),
      );
      toast.success(
        `Member status updated to ${newIsActive ? "ACTIVE" : "INACTIVE"}.`,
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

  const filteredMembers = useMemo(() => {
    let result = allMembers;

    if (roleFilter !== "ALL") {
      result = result.filter((m) => m.role === roleFilter);
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          m.displayCode?.toLowerCase().includes(q) ||
          m.email?.toLowerCase().includes(q) ||
          m.phoneNumber?.toLowerCase().includes(q),
      );
    }

    return result;
  }, [allMembers, search, roleFilter]);

  const noResults = search.trim().length > 0 && filteredMembers.length === 0;

  const total = filteredMembers.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const paged = useMemo(
    () => filteredMembers.slice((page - 1) * pageSize, page * pageSize),
    [filteredMembers, page, pageSize],
  );

  const TOTAL_COLS = 7;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            In-House Members
          </h1>
          <p className="text-sm text-muted-foreground">
            Search, filter and manage Agent and Sub-Agent accounts.
          </p>
        </div>
        <Button
          className="bg-primary text-black hover:text-white"
          onClick={() => navigate("/inhouse-members/create")}
        >
          <Plus className="mr-1 h-4 w-4" />
          Add Member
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

          <Select
            value={roleFilter}
            onValueChange={(v) => setRoleFilter(v as "ALL" | InHouseMemberRole)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Filter by role" />
            </SelectTrigger>
            <SelectContent>
              {ROLE_FILTER_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {noResults ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <UserRound className="h-6 w-6" />
            </div>

            <div>
              <p className="text-base font-semibold">No members found</p>
              <p className="text-sm text-muted-foreground">
                No member matching{" "}
                <span className="font-mono">"{search}"</span> exists yet.
              </p>
            </div>

            <Button onClick={() => navigate("/inhouse-members/create")}>
              <Plus className="mr-1 h-4 w-4" />
              Add Member
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Member List</CardTitle>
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
                    <TableHead>Role</TableHead>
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
                        No members found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paged.map((m) => {
                      const isExpanded = expandedId === m.id;

                      return (
                        <React.Fragment key={m.id}>
                          <TableRow>
                            <TableCell className="font-mono text-xs">
                              {m.displayCode}
                            </TableCell>

                            <TableCell className="font-medium">
                              {m.name}
                            </TableCell>

                            <TableCell>
                              <MemberRoleBadge role={m.role} />
                            </TableCell>

                            <TableCell className="hidden md:table-cell">
                              {m.email ?? "—"}
                            </TableCell>

                            <TableCell className="hidden md:table-cell">
                              {m.phoneNumber ?? "—"}
                            </TableCell>

                            <TableCell>
                              <MemberStatusBadge isActive={m.isActive} />
                            </TableCell>

                            <TableCell>
                              <MemberStatusSelect
                                memberId={m.id}
                                isActive={m.isActive}
                                updating={updatingId === m.id}
                                onChange={handleStatusChange}
                              />
                            </TableCell>

                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 gap-1.5 text-xs"
                                onClick={() =>
                                  setExpandedId(isExpanded ? null : m.id)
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
                            <MemberDetailPanel
                              key={`${m.id}-detail`}
                              member={m}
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