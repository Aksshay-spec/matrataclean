// src/pages/AdminDonorRequests.tsx
import { Fragment, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { ChevronDown, ChevronRight } from "lucide-react";
import { toast } from "sonner";

import {
  donorRequestService,
  REQUEST_STATUSES,
  type DonorRequest,
  type DonorRequestStatus,
} from "@/services/adminDonorRequestService";
import {
  requestStatusLabel,
  TERMINAL_STATUSES,
  isStatusOptionDisabled,
} from "@/lib/donorRequestStatus";
import { RequestFlowTimeline } from "@/components/donor-requests/RequestFlowTimeline";
import { CancelReasonDialog } from "@/components/donor-requests/CancelReasonDialog";

const STATUS_TONE: Record<string, string> = {
  REQUESTED: "secondary",
  PENDING: "secondary",
  APPROVED: "default",
  DOCUMENT_CREATION: "default",
  PICKED_UP: "default",
  ASSIGNED: "default",
  IN_PROCESS: "secondary",
  COMPLETED: "default",
  REJECTED: "destructive",
  CANCELLED: "destructive",
};

const TOTAL_COLS = 8;

// ─── Request List tab content ──────────────────────────────────────────────

function RequestListTab() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<DonorRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [cancelTarget, setCancelTarget] = useState<DonorRequest | null>(null);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await donorRequestService.list();
      setRequests(data);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to load donor requests",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRequests();
  }, []);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyStatusChange = async (
    request: DonorRequest,
    newStatus: DonorRequestStatus,
    remarks?: string,
  ) => {
    setUpdatingId(request.id);
    const previousStatus = request.status;
    setRequests((prev) =>
      prev.map((r) => (r.id === request.id ? { ...r, status: newStatus } : r)),
    );

    try {
      const updated = await donorRequestService.updateStatus(
        request.id,
        newStatus,
        undefined,
        remarks,
      );
      setRequests((prev) =>
        prev.map((r) =>
          r.id === request.id
            ? { ...r, ...updated, center: updated.center ?? r.center }
            : r,
        ),
      );
      toast.success(
        `Request ${request.displayCode} marked as ${requestStatusLabel(newStatus)}.`,
      );
    } catch (err: any) {
      setRequests((prev) =>
        prev.map((r) =>
          r.id === request.id ? { ...r, status: previousStatus } : r,
        ),
      );
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to update request status";
      toast.error(msg);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleStatusChange = (
    request: DonorRequest,
    newStatus: DonorRequestStatus,
  ) => {
    if (newStatus === request.status) return;

    if (newStatus === "APPROVED") {
      navigate(`/admin/donor-requests/${request.id}/approve`);
      return;
    }

    // Requirement #1 — cancelling needs a reason before it's sent.
    if (newStatus === "CANCELLED") {
      setCancelTarget(request);
      return;
    }

    applyStatusChange(request, newStatus);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle className="text-base">Request List</CardTitle>
        <Badge variant="secondary">
          {requests.length} result{requests.length === 1 ? "" : "s"}
        </Badge>
      </CardHeader>

      <CardContent>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8" />
                <TableHead>Request Code</TableHead>
                <TableHead>Center</TableHead>
                <TableHead>Blood Group</TableHead>
                <TableHead>Donor</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Bank</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell
                    colSpan={TOTAL_COLS}
                    className="py-10 text-center text-muted-foreground"
                  >
                    Loading...
                  </TableCell>
                </TableRow>
              ) : requests.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={TOTAL_COLS}
                    className="py-10 text-center text-muted-foreground"
                  >
                    No donor requests yet.
                  </TableCell>
                </TableRow>
              ) : (
                requests.map((r) => {
                  const isTerminal = TERMINAL_STATUSES.includes(r.status);
                  const isExpanded = expandedIds.has(r.id);

                  return (
                    // FIXED — same issue as CenterDonorRequestStatus.tsx:
                    // this row group renders 1 or 2 TableRows depending on
                    // isExpanded, and a shorthand <>...</> fragment
                    // returned from .map() can't carry a `key`, so React
                    // was reconciling this row group by list position
                    // only. A keyed React.Fragment fixes it so the flow
                    // timeline row reliably renders/updates after a
                    // status change (e.g. marking COMPLETED).
                    <Fragment key={r.id}>
                      <TableRow>
                        <TableCell>
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-foreground"
                            onClick={() => toggleExpanded(r.id)}
                            aria-label="Toggle request flow"
                          >
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </button>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {r.displayCode}
                        </TableCell>
                        <TableCell>
                          {r.center?.centerName ?? "—"}
                          {r.center?.displayCode && (
                            <span className="ml-1 text-xs text-muted-foreground">
                              ({r.center.displayCode})
                            </span>
                          )}
                        </TableCell>
                        <TableCell>{r.bloodGroup ?? "—"}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {r.donor?.aadhaarNumber ?? (
                            <span className="font-sans text-muted-foreground">
                              Not assigned
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-xs">
                          {/* Approved by which bank — blank until approved */}
                          {r.history.some((h) => h.newStatus === "APPROVED")
                            ? (r.bank?.name ?? "Matrata")
                            : "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              variant={
                                (STATUS_TONE[r.status] as any) ?? "secondary"
                              }
                              className="hidden sm:inline-flex"
                            >
                              {requestStatusLabel(r.status)}
                            </Badge>
                            <Select
                              value={r.status}
                              disabled={updatingId === r.id || isTerminal}
                              onValueChange={(v) =>
                                handleStatusChange(r, v as DonorRequestStatus)
                              }
                            >
                              <SelectTrigger className="h-8 w-[170px]">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {REQUEST_STATUSES.map((s) => (
                                  <SelectItem
                                    key={s}
                                    value={s}
                                    disabled={isStatusOptionDisabled(
                                      r.status,
                                      s,
                                    )}
                                  >
                                    {requestStatusLabel(s)}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </TableCell>
                      </TableRow>

                      {isExpanded && (
                        <TableRow>
                          <TableCell colSpan={TOTAL_COLS} className="bg-muted/30">
                            <div className="px-2 py-3">
                              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Request Flow
                              </p>
                              <RequestFlowTimeline history={r.history} />
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </CardContent>

      <CancelReasonDialog
        open={!!cancelTarget}
        onOpenChange={(o) => {
          if (!o) setCancelTarget(null);
        }}
        requestCode={cancelTarget?.displayCode}
        submitting={updatingId === cancelTarget?.id}
        onConfirm={async (remarks) => {
          if (!cancelTarget) return;
          await applyStatusChange(cancelTarget, "CANCELLED", remarks);
          setCancelTarget(null);
        }}
      />
    </Card>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────

export default function AdminDonorRequests() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Donor Requests
          </h1>
          <p className="text-sm text-muted-foreground">
            Review donor matching requests submitted by centers and update their
            status.
          </p>
        </div>
      </div>

      <RequestListTab />
    </div>
  );
}