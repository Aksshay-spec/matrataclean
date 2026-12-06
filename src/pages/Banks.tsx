// src/pages/Banks.tsx
// Admin → list of Sub-Admins (Banks). Admin can add, edit, delete and
// activate/deactivate. Banks themselves have no login or dashboard.
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronDown,
  ChevronUp,
  Landmark,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";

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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

import { bankService, type Bank } from "@/services/bankService";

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

function Field({ label, value }: { label: string; value: any }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-sm">{val(value)}</span>
    </div>
  );
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <Badge variant={isActive ? "default" : "outline"}>
      {isActive ? "ACTIVE" : "INACTIVE"}
    </Badge>
  );
}

const STATUS_OPTIONS = ["ACTIVE", "INACTIVE"] as const;
const STATUS_FILTER_OPTIONS = [
  { value: "ALL", label: "All Statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
] as const;

const TOTAL_COLS = 8;

export default function Banks() {
  const navigate = useNavigate();

  const [allBanks, setAllBanks] = useState<Bank[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "ACTIVE" | "INACTIVE"
  >("ALL");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Bank | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        setAllBanks(await bankService.list());
      } catch (err: any) {
        toast.error(
          err?.response?.data?.message || err?.message || "Failed to load banks",
        );
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    setPage(1);
    setExpandedId(null);
  }, [search, statusFilter]);

  const handleStatusChange = async (bankId: string, isActive: boolean) => {
    setUpdatingId(bankId);
    try {
      const updated = await bankService.updateStatus(bankId, isActive);
      setAllBanks((prev) =>
        prev.map((b) =>
          b.id === bankId ? { ...b, isActive: updated.isActive } : b,
        ),
      );
      toast.success(`Bank status updated to ${isActive ? "ACTIVE" : "INACTIVE"}.`);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to update status",
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await bankService.remove(deleteTarget.id);
      setAllBanks((prev) => prev.filter((b) => b.id !== deleteTarget.id));
      toast.success("Bank deleted successfully.");
      setDeleteTarget(null);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || err?.message || "Failed to delete bank",
      );
    } finally {
      setDeleting(false);
    }
  };

  const filtered = useMemo(() => {
    let result = allBanks;

    if (statusFilter !== "ALL") {
      result = result.filter((b) =>
        statusFilter === "ACTIVE" ? b.isActive : !b.isActive,
      );
    }

    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.displayCode?.toLowerCase().includes(q) ||
          b.email?.toLowerCase().includes(q) ||
          b.phoneNumber?.toLowerCase().includes(q) ||
          b.city?.toLowerCase().includes(q),
      );
    }

    return result;
  }, [allBanks, search, statusFilter]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const paged = useMemo(
    () => filtered.slice((page - 1) * pageSize, page * pageSize),
    [filtered, page, pageSize],
  );

  const noResults = search.trim().length > 0 && filtered.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Banks (Sub-Admins)
          </h1>
          <p className="text-sm text-muted-foreground">
            Add and manage banks. Banks do not have a login or dashboard.
          </p>
        </div>
        <Button
          className="bg-primary text-black hover:text-white"
          onClick={() => navigate("/banks/create")}
        >
          <Plus className="mr-1 h-4 w-4" />
          Add Bank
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
              placeholder="Search by name, code, email, mobile, city…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>

          <Select
            value={statusFilter}
            onValueChange={(v) =>
              setStatusFilter(v as "ALL" | "ACTIVE" | "INACTIVE")
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_FILTER_OPTIONS.map((opt) => (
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
              <Landmark className="h-6 w-6" />
            </div>
            <div>
              <p className="text-base font-semibold">No banks found</p>
              <p className="text-sm text-muted-foreground">
                No bank matching{" "}
                <span className="font-mono">"{search}"</span> exists yet.
              </p>
            </div>
            <Button onClick={() => navigate("/banks/create")}>
              <Plus className="mr-1 h-4 w-4" />
              Add Bank
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Bank List</CardTitle>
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
                        No banks added yet.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paged.map((b) => {
                      const isExpanded = expandedId === b.id;
                      return (
                        <React.Fragment key={b.id}>
                          <TableRow>
                            <TableCell className="font-mono text-xs">
                              {b.displayCode}
                            </TableCell>
                            <TableCell className="font-medium">{b.name}</TableCell>
                            <TableCell className="hidden md:table-cell">
                              {b.email ?? "—"}
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              {b.phoneNumber ?? "—"}
                            </TableCell>
                            <TableCell className="hidden lg:table-cell">
                              {b.city ?? "—"}
                            </TableCell>
                            <TableCell>
                              <StatusBadge isActive={b.isActive} />
                            </TableCell>
                            <TableCell>
                              <Select
                                value={b.isActive ? "ACTIVE" : "INACTIVE"}
                                disabled={updatingId === b.id}
                                onValueChange={(s) => {
                                  const next = s === "ACTIVE";
                                  if (next !== b.isActive)
                                    handleStatusChange(b.id, next);
                                }}
                              >
                                <SelectTrigger className="h-8 w-[130px] text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {STATUS_OPTIONS.map((s) => (
                                    <SelectItem key={s} value={s} className="text-xs">
                                      {s}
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
                                  onClick={() =>
                                    setExpandedId(isExpanded ? null : b.id)
                                  }
                                >
                                  Details
                                  {isExpanded ? (
                                    <ChevronUp className="h-3.5 w-3.5" />
                                  ) : (
                                    <ChevronDown className="h-3.5 w-3.5" />
                                  )}
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  aria-label="Manage donors"
                                  title="Manage donors"
                                  onClick={() =>
                                    navigate(`/banks/${b.id}/donors`)
                                  }
                                >
                                  <Users className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8"
                                  aria-label="Edit bank"
                                  onClick={() => navigate(`/banks/edit/${b.id}`)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-8 w-8 text-destructive hover:text-destructive"
                                  aria-label="Delete bank"
                                  onClick={() => setDeleteTarget(b)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>

                          {isExpanded && (
                            <TableRow className="bg-muted/30 hover:bg-muted/40">
                              <TableCell colSpan={TOTAL_COLS} className="px-6 py-5">
                                <div className="space-y-3">
                                  <h4 className="border-b pb-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                                    Bank Information
                                  </h4>
                                  <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
                                    <Field label="Name" value={b.name} />
                                    <Field label="Display Code" value={b.displayCode} />
                                    <Field label="Role" value="Sub-Admin / Bank" />
                                    <Field label="Email" value={b.email} />
                                    <Field label="Mobile Number" value={b.phoneNumber} />
                                    <Field label="Address" value={b.address} />
                                    <Field label="State" value={b.state} />
                                    <Field label="City" value={b.city} />
                                    <Field label="Active" value={b.isActive} />
                                    <Field
                                      label="Created"
                                      value={formatDateTime(b.createdAt)}
                                    />
                                    <Field
                                      label="Updated"
                                      value={formatDateTime(b.updatedAt)}
                                    />
                                  </div>
                                </div>
                              </TableCell>
                            </TableRow>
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

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this bank?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `"${deleteTarget.name}" (${deleteTarget.displayCode}) will be permanently removed. This cannot be undone.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
            >
              {deleting ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}