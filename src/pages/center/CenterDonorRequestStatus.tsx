// frontend/src/pages/center/CenterDonorRequestStatus.tsx
import { Fragment, useEffect, useState } from "react";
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
  type DonorRequest,
} from "@/services/center/donorRequestService";
import {
  requestStatusLabel,
  CENTER_NEXT_STATUSES,
  isCenterStatusEditable,
  type DonorRequestStatus,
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

// Request Code, Blood Group, Donor, Created, Status — plus the leading
// toggle-chevron column = 6 total. (FIXED — this was hardcoded to 7,
// copy-pasted from the Admin page which has an extra "Center" column
// that doesn't exist here. A colSpan bigger than the table's real
// column count doesn't crash anything, but it's wrong and worth fixing
// alongside the actual bug below.)
const TOTAL_COLS = 6;

export default function CenterDonorRequestStatus() {
  const [requests, setRequests] = useState<DonorRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [cancelTarget, setCancelTarget] = useState<DonorRequest | null>(null);

  const loadRequests = async () => {
    setLoading(true);
    try {
      // The backend already scopes this to the logged-in center's own
      // requests (req.user.role === "CENTER" -> centerId filter) — same
      // endpoint the existing center DonorRequests page uses.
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
        remarks,
      );
      setRequests((prev) =>
        prev.map((r) => (r.id === request.id ? { ...r, ...updated } : r)),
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

    if (newStatus === "CANCELLED") {
      setCancelTarget(request);
      return;
    }

    applyStatusChange(request, newStatus);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Donor Request Status
        </h1>
        <p className="text-sm text-muted-foreground">
          Track your submitted donor requests and update their progress once
          they've been approved.
        </p>
      </div>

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
                  <TableHead>Blood Group</TableHead>
                  <TableHead>Donor</TableHead>
                  <TableHead>Created</TableHead>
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
                    const editable = isCenterStatusEditable(r.status);
                    const isExpanded = expandedIds.has(r.id);

                    return (
                      // FIXED — this row can render either 1 TableRow
                      // (collapsed) or 2 (expanded, with the flow
                      // timeline row), and marking a request COMPLETED
                      // also changes this row's own shape (the status
                      // <Select> collapses into a plain <span> once
                      // isCenterStatusEditable(status) goes false). A
                      // shorthand <>...</> fragment returned from .map()
                      // can't carry a `key`, so React had nothing stable
                      // to track this row-group by across that shape
                      // change — it was reconciling purely by list
                      // position, which is exactly what let the second
                      // (flow timeline) TableRow silently fail to render
                      // after a status update. A real, keyed
                      // React.Fragment fixes it.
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

                              {editable ? (
                                <Select
                                  value={r.status}
                                  disabled={updatingId === r.id}
                                  onValueChange={(v) =>
                                    handleStatusChange(
                                      r,
                                      v as DonorRequestStatus,
                                    )
                                  }
                                >
                                  <SelectTrigger className="h-8 w-[170px]">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent>
                                    {/* current status always shown so
                                        the select has a valid value */}
                                    {![...CENTER_NEXT_STATUSES, r.status].includes(
                                      r.status,
                                    ) && null}
                                    <SelectItem value={r.status} disabled>
                                      {requestStatusLabel(r.status)} (current)
                                    </SelectItem>
                                    {CENTER_NEXT_STATUSES.filter(
                                      (s) => s !== r.status,
                                    ).map((s) => (
                                      <SelectItem key={s} value={s}>
                                        {requestStatusLabel(s)}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  {r.status === "REQUESTED" ||
                                  r.status === "PENDING"
                                    ? "Awaiting admin approval"
                                    : "No further action"}
                                </span>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>

                        {isExpanded && (
                          <TableRow>
                            <TableCell
                              colSpan={TOTAL_COLS}
                              className="bg-muted/30"
                            >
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
    </div>
  );
}