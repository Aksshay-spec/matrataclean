// src/pages/Centers.tsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronDown,
  ChevronUp,
  Plus,
  Search,
  Building2,
  Pencil,
} from "lucide-react";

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

import { centerService, type Center } from "@/services/centerService";

// ─── Detail field helpers ────────────────────────────────────────────────────

function val(v: any): string {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  return String(v);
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

function CenterStatusBadge({ status }: { status: string }) {
  const variantMap = {
    ACTIVE: "default",
    PENDING: "secondary",
    INACTIVE: "outline",
    SUSPENDED: "destructive",
  } as const;

  return (
    <Badge
      variant={variantMap[status as keyof typeof variantMap] ?? "secondary"}
    >
      {status ?? "—"}
    </Badge>
  );
}

// ─── Status update dropdown ──────────────────────────────────────────────────

const CENTER_STATUS_OPTIONS = [
  "PENDING",
  "ACTIVE",
  "INACTIVE",
  "SUSPENDED",
] as const;

interface CenterStatusSelectProps {
  centerId: string;
  status: string;
  updating: boolean;
  onChange: (centerId: string, status: string) => void;
}

function CenterStatusSelect({
  centerId,
  status,
  updating,
  onChange,
}: CenterStatusSelectProps) {
  return (
    <Select
      value={status}
      disabled={updating}
      onValueChange={(newStatus) => {
        if (newStatus !== status) onChange(centerId, newStatus);
      }}
    >
      <SelectTrigger className="h-8 w-[130px] text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {CENTER_STATUS_OPTIONS.map((s) => (
          <SelectItem key={s} value={s} className="text-xs">
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

// ─── Expanded detail panel ───────────────────────────────────────────────────

interface CenterDetailPanelProps {
  center: Center;
  colSpan: number;
}

function CenterDetailPanel({ center, colSpan }: CenterDetailPanelProps) {
  return (
    <TableRow className="bg-muted/30 hover:bg-muted/40">
      <TableCell colSpan={colSpan} className="px-6 py-5">
        <div className="space-y-6">
          {/* ── Center Info ── */}
          <Section title="Center Information">
            <Field label="Center Name" value={center.centerName} />
            <Field label="Display Code" value={center.displayCode} />
            <Field label="Status" value={center.status} />
            <Field label="Doctor Name" value={center.doctorName} />
            <Field label="Counsellor Name" value={center.counsellorName} />
            <Field label="Contact Person" value={center.contactPerson} />
            <Field label="Mobile Number" value={center.mobileNumber} />
            <Field label="Email" value={center.email} />
          </Section>

          {/* ── Address ── */}
          <Section title="Address">
            <Field label="Address" value={center.address} />
            <Field label="City" value={center.city} />
            <Field label="State" value={center.state} />
          </Section>

          {/* ── Business Rules ── */}
          <Section title="Business Rules">
            <Field
              label="Number of donors"
              value={
                center.businessRule?.creditLimit != null
                  ? `${center.businessRule.creditLimit.toLocaleString("en-IN")}`
                  : null
              }
            />
            <Field
              label="TCS %"
              value={
                center.businessRule?.tcs != null
                  ? `${center.businessRule.tcs}%`
                  : null
              }
            />
            <Field
              label="Agreed Price"
              value={
                center.businessRule?.costPerDonor != null
                  ? `₹${center.businessRule.costPerDonor}`
                  : null
              }
            />
            <Field
              label="Policy charge included in Agreed Price"
              value={
                center.businessRule?.agreedPriceIncludesPolicy == true
                  ? `Yes`
                  : "No"
              }
            />
            <Field
              label="Cost/Donor"
              value={
                center.businessRule?.costPerDonorDocument != null
                  ? `₹${center.businessRule.costPerDonorDocument}`
                  : null
              }
            />
          </Section>
        </div>
      </TableCell>
    </TableRow>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────

export default function Centers() {
  const navigate = useNavigate();

  const [allCenters, setAllCenters] = useState<Center[]>([]);
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // NEW: track which center's status is currently being updated
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    const loadCenters = async () => {
      setLoading(true);
      try {
        const data = await centerService.list();
        setAllCenters(data);
      } finally {
        setLoading(false);
      }
    };

    loadCenters();
  }, []);

  useEffect(() => {
    setPage(1);
    setExpandedId(null);
  }, [search]);

  // NEW: handle status change from the dropdown
  const handleStatusChange = async (centerId: string, newStatus: string) => {
    setUpdatingId(centerId);
    try {
      const updated = await centerService.updateStatus(centerId, newStatus);
      setAllCenters((prev) =>
        prev.map((c) =>
          c.id === centerId ? { ...c, status: updated.status ?? newStatus } : c,
        ),
      );
      toast.success(`Center status updated to ${newStatus}.`);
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

  const filteredCenters = useMemo(() => {
    if (!search.trim()) return allCenters;
    const q = search.toLowerCase();
    return allCenters.filter(
      (c) =>
        c.centerName.toLowerCase().includes(q) ||
        c.displayCode?.toLowerCase().includes(q) ||
        c.city?.toLowerCase().includes(q) ||
        c.state?.toLowerCase().includes(q) ||
        c.contactPerson?.toLowerCase().includes(q),
    );
  }, [allCenters, search]);

  const noResults = search.trim().length > 0 && filteredCenters.length === 0;

  const total = filteredCenters.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const paged = useMemo(
    () => filteredCenters.slice((page - 1) * pageSize, page * pageSize),
    [filteredCenters, page, pageSize],
  );

  // NEW: one extra column for the status dropdown
  const TOTAL_COLS = 10;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Centers
          </h1>
          <p className="text-sm text-muted-foreground">
            Search, filter and manage center records.
          </p>
        </div>
        <Button
          className="bg-primary text-black hover:text-white"
          onClick={() => navigate("/centers/create")}
        >
          <Plus className="mr-1 h-4 w-4" />
          Add Center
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
              placeholder="Search by name, city, state, contact person…"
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
              <Building2 className="h-6 w-6" />
            </div>

            <div>
              <p className="text-base font-semibold">No centers found</p>
              <p className="text-sm text-muted-foreground">
                No center matching <span className="font-mono">"{search}"</span>{" "}
                exists yet.
              </p>
            </div>

            <Button onClick={() => navigate("/centers/create")}>
              <Plus className="mr-1 h-4 w-4" />
              Add Center
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Center List</CardTitle>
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
                    <TableHead>Center Name</TableHead>
                    <TableHead className="hidden md:table-cell">
                      Doctor
                    </TableHead>
                    <TableHead className="hidden md:table-cell">
                      Contact
                    </TableHead>
                    <TableHead className="hidden md:table-cell">
                      State
                    </TableHead>
                    <TableHead className="hidden md:table-cell">City</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Update Status</TableHead>
                    <TableHead className="text-right">Edit</TableHead>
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
                        No centers found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paged.map((c) => {
                      const isExpanded = expandedId === c.id;

                      return (
                        <React.Fragment key={c.id}>
                          <TableRow>
                            <TableCell className="font-mono text-xs">
                              {c.displayCode}
                            </TableCell>

                            <TableCell className="font-medium">
                              {c.centerName}
                            </TableCell>

                            <TableCell className="hidden md:table-cell">
                              {c.doctorName ?? "—"}
                            </TableCell>

                            <TableCell className="hidden md:table-cell">
                              {c.contactPerson ?? "—"}
                            </TableCell>

                            <TableCell className="hidden md:table-cell">
                              {c.state ?? "—"}
                            </TableCell>

                            <TableCell className="hidden md:table-cell">
                              {c.city ?? "—"}
                            </TableCell>

                            <TableCell>
                              <CenterStatusBadge status={c.status} />
                            </TableCell>

                            {/* NEW: status update dropdown, right before Details */}
                            <TableCell>
                              <CenterStatusSelect
                                centerId={c.id}
                                status={c.status}
                                updating={updatingId === c.id}
                                onChange={handleStatusChange}
                              />
                            </TableCell>
                            {/* NEW: edit button */}
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 gap-1.5 text-xs"
                                onClick={() =>
                                  navigate(`/centers/edit/${c.id}`)
                                }
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </Button>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 gap-1.5 text-xs"
                                onClick={() =>
                                  setExpandedId(isExpanded ? null : c.id)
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
                            <CenterDetailPanel
                              key={`${c.id}-detail`}
                              center={c}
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
