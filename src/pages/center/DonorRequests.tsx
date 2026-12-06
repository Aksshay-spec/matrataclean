// frontend/src/pages/center/DonorRequests.tsx
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, AlertTriangle } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

import {
  donorRequestService,
  BLOOD_GROUPS,
  type DonorRequest,
  type DonorRequestDocumentCharge,
} from "@/services/center/donorRequestService";
import {
  creditLimitService,
  type CreditLimitStatus,
} from "@/services/center/creditLimitService";

// Status-update pieces reused from CenterDonorRequestStatus.tsx — same
// lib helpers, same Cancel dialog. The Action column below now hosts
// the same Badge + Select combo that page uses under its Status column.
import {
  requestStatusLabel,
  CENTER_NEXT_STATUSES,
  isCenterStatusEditable,
  type DonorRequestStatus,
} from "@/lib/donorRequestStatus";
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

const DONOR_TYPES = ["Normal", "Premium", "Super Premium"];

// Platform Charge / Policy Charge cell — live now: reflects
// documentRequest.platformChargePaid / policyChargePaid (null
// documentRequest, e.g. before pickup, renders as Pending same as an
// unpaid one).
function ChargeBadge({ paid }: { paid: boolean }) {
  return (
    <Badge variant={paid ? "default" : "secondary"}>
      {paid ? "Paid" : "Pending"}
    </Badge>
  );
}

// NEW — a request "used credit" for its platform charge (chosen on
// DocumentPlatformChargeGate.tsx) and is still sitting unpaid/PENDING.
// Combined with the center-wide credit standing (available < assigned,
// i.e. some credit is currently in use) per the agreed business rule.
function usedCreditForPendingCharge(
  doc: DonorRequestDocumentCharge | null | undefined,
  credit: CreditLimitStatus | null,
): boolean {
  if (!doc?.paidUsingCredit) return false;
  if (doc.status !== "PENDING") return false;
  if (!credit || credit.creditLimit === null) return false;
  const available = credit.availableCreditLimit ?? credit.creditLimit;
  return available < credit.creditLimit || available <= 0;
}

// NEW — same as above but also covers a request that's since moved on
// to COMPLETED (platform charge later settled) — used to gate the
// Policy Charge column's "Under process" label when the policy charge
// is already included in the center's agreed price.
function usedCreditUnderProcess(
  doc: DonorRequestDocumentCharge | null | undefined,
  credit: CreditLimitStatus | null,
): boolean {
  if (doc?.policyChargePaid) return false; // already paid — show Paid, not Under process
  if (!doc?.paidUsingCredit) return false;
  if (doc.status !== "PENDING" && doc.status !== "COMPLETED") return false;
  if (!credit || credit.creditLimit === null) return false;
  const available = credit.availableCreditLimit ?? credit.creditLimit;
  return available < credit.creditLimit || available <= 0;
}

// NEW — "point 1 and point 2" of the payment gate flow are considered
// done once the platform charge is either actually paid, or deferred
// via "Use Credit Limit". Powers the "Upload Policy" button (shown
// only when the center's agreed price does NOT include the policy
// charge).
function platformChargeGateResolved(
  doc: DonorRequestDocumentCharge | null | undefined,
): boolean {
  return !!(doc?.platformChargePaid || doc?.paidUsingCredit);
}

// Platform Charge column — Paid / Paid using credit / Pending.
function PlatformChargeCell({
  doc,
  credit,
}: {
  doc: DonorRequestDocumentCharge | null | undefined;
  credit: CreditLimitStatus | null;
}) {
  if (usedCreditForPendingCharge(doc, credit)) {
    return (
      <Badge className="bg-amber-400 text-black hover:bg-amber-400">
        Paid using credit
      </Badge>
    );
  }
  return <ChargeBadge paid={!!doc?.platformChargePaid} />;
}

// Policy Charge column — behavior depends on whether this center's
// agreed price includes the policy charge:
//   - included: normal Paid/Pending badge, except "Under process"
//     while the platform charge for this request is being covered by
//     credit.
//   - not included: an "Upload Policy" button once the platform
//     charge step is resolved (paid directly or via credit); Pending
//     badge until then.
function PolicyChargeCell({
  doc,
  credit,
  onUploadPolicy,
}: {
  doc: DonorRequestDocumentCharge | null | undefined;
  credit: CreditLimitStatus | null;
  onUploadPolicy: (documentRequestId: string) => void;
}) {
  const policyIncluded = !!credit?.agreedPriceIncludesPolicy;

  if (policyIncluded) {
    if (usedCreditUnderProcess(doc, credit)) {
      return (
        <Badge className="bg-amber-400 text-black hover:bg-amber-400">
          Under process
        </Badge>
      );
    }
    return <ChargeBadge paid={!!doc?.policyChargePaid} />;
  }

  if (platformChargeGateResolved(doc) && doc?.id) {
    return (
      <Button
        size="sm"
        className="h-8 gap-1.5 text-xs bg-primary text-black hover:text-white"
        onClick={() => onUploadPolicy(doc.id)}
      >
        Upload Policy
      </Button>
    );
  }

  return <ChargeBadge paid={!!doc?.policyChargePaid} />;
}

// ─── New Request Dialog — unchanged ────────────────────────────────────────

interface NewRequestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: () => void;
}

function NewRequestDialog({
  open,
  onOpenChange,
  onCreated,
}: NewRequestDialogProps) {
  const [wantBloodGroup, setWantBloodGroup] = useState(false);
  const [bloodGroup, setBloodGroup] = useState<string>("");
  const [donorType, setDonorType] = useState<string>("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    setWantBloodGroup(false);
    setBloodGroup("");
    setDonorType("");
    setRemarks("");
  };

  const canSubmit = !!donorType && wantBloodGroup && !!bloodGroup;

  const onSubmit = async () => {
    if (!donorType) {
      toast.error("Please select a Donor Type.");
      return;
    }
    if (!canSubmit) {
      toast.error("Select Blood Group and choose a value for it.");
      return;
    }
    setSubmitting(true);
    try {
      await donorRequestService.create({
        bloodGroup,
        remarks: remarks || undefined,
      });
      toast.success("Donor request submitted successfully.");
      resetForm();
      onOpenChange(false);
      onCreated();
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to submit request";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) resetForm();
        onOpenChange(o);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New Donor Request</DialogTitle>
          <DialogDescription>
            Select the criteria you'd like a donor matched on. Check a box to
            enable its dropdown.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 py-2">
          <div className="space-y-1.5">
            <Label htmlFor="donorType">
              Donor Type <span className="text-destructive">*</span>
            </Label>
            <Select value={donorType} onValueChange={setDonorType}>
              <SelectTrigger id="donorType" className="w-full">
                <SelectValue placeholder="Select donor type" />
              </SelectTrigger>
              <SelectContent>
                {DONOR_TYPES.map((dt) => (
                  <SelectItem key={dt} value={dt}>
                    {dt}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2">
              <Checkbox
                checked={wantBloodGroup}
                onCheckedChange={(c) => {
                  const checked = c === true;
                  setWantBloodGroup(checked);
                  if (!checked) setBloodGroup("");
                }}
              />
              <span className="text-sm font-medium">
                Blood Group <span className="text-destructive">*</span>
              </span>
            </label>
            <Select
              value={bloodGroup}
              onValueChange={setBloodGroup}
              disabled={!wantBloodGroup}
            >
              <SelectTrigger className="ml-6 w-[calc(100%-1.5rem)]">
                <SelectValue placeholder="Select blood group" />
              </SelectTrigger>
              <SelectContent>
                {BLOOD_GROUPS.map((bg) => (
                  <SelectItem key={bg} value={bg}>
                    {bg}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="remarks">Remarks (optional)</Label>
            <Textarea
              id="remarks"
              placeholder="Any additional notes for this request..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={onSubmit} disabled={submitting || !canSubmit}>
            {submitting ? "Submitting..." : "Submit Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Request List tab content ──────────────────────────────────────────
//
// Action column: previously showed a "Request For Document" button.
// That's removed — the Action column now hosts the same status Badge +
// Select combo used in CenterDonorRequestStatus.tsx's Status column
// (same handleStatusChange / applyStatusChange / CancelReasonDialog
// pattern, same donorRequestService.updateStatus call), since it's the
// place a center actually progresses a request's lifecycle.
//
// Two new columns — Platform Charge / Policy Charge — read straight off
// the request's linked documentRequest (platformChargePaid /
// policyChargePaid). A request with no documentRequest yet (not picked
// up) or one that isn't paid both render as "Pending".

function RequestListTab() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<DonorRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<DonorRequest | null>(null);

  // NEW — center-wide credit limit standing + agreedPriceIncludesPolicy,
  // used to render the Platform Charge / Policy Charge columns below.
  const [creditStatus, setCreditStatus] = useState<CreditLimitStatus | null>(
    null,
  );


  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const [data, credit] = await Promise.all([
        donorRequestService.list(),
        creditLimitService.getStatus().catch(() => null),
      ]);
      setRequests(data);
      setCreditStatus(credit);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const onUploadPolicy = (documentRequestId: string) => {
    navigate(`/center/donor-requests/document/${documentRequestId}/policy-upload`);
  };

  // Same pattern as CenterDonorRequestStatus.tsx: optimistic update,
  // rollback on failure, toast either way.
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

  // Request Code, Blood Group, View Count, Donor, Status, Platform
  // Charge, Policy Charge, Created, Action.
  const TOTAL_COLS = 9;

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
          <TooltipProvider>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request Code</TableHead>
                  <TableHead>Blood Group</TableHead>
                  <TableHead>Donor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Platform Charge</TableHead>
                  <TableHead>Policy Charge</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Action</TableHead>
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
                      No donor requests yet. Click "New Request" to create one.
                    </TableCell>
                  </TableRow>
                ) : (
                  requests.map((r) => {
                    const editable = isCenterStatusEditable(r.status);

                    return (
                      <TableRow key={r.id}>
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
                        <TableCell>
                          <Badge
                            variant={
                              (STATUS_TONE[r.status] as any) ?? "secondary"
                            }
                          >
                            {requestStatusLabel(r.status)}
                          </Badge>
                        </TableCell>

                        {/* Platform Charge — live: Pending until the
                            request's auto-created documentRequest has
                            platformChargePaid = true, or "Paid using
                            credit" once deferred via the payment gate. */}
                        <TableCell>
                          <PlatformChargeCell
                            doc={r.documentRequest}
                            credit={creditStatus}
                          />
                        </TableCell>

                        {/* Policy Charge — Paid/Pending (or "Under
                            process" while credit-deferred) when the
                            policy charge is included in the agreed
                            price; an "Upload Policy" button once the
                            platform charge step is resolved otherwise. */}
                        <TableCell>
                          <PolicyChargeCell
                            doc={r.documentRequest}
                            credit={creditStatus}
                            onUploadPolicy={onUploadPolicy}
                          />
                        </TableCell>

                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </TableCell>

                        {/* Action — same Badge/Select status-editor as
                            CenterDonorRequestStatus.tsx's Status column. */}
                        <TableCell className="text-right">
                          <div className="flex flex-wrap items-center justify-end gap-2">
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
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TooltipProvider>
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

// ─── Main page ───────────────────────────────────────────────────────────────

export default function DonorRequests() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  // Credit-limit status — governs whether the center can open the
  // "Donor Request" flow right now.
  const [creditStatus, setCreditStatus] = useState<CreditLimitStatus | null>(
    null,
  );
  const [creditLoading, setCreditLoading] = useState(true);

  const loadCreditStatus = useCallback(async () => {
    setCreditLoading(true);
    try {
      const status = await creditLimitService.getStatus();
      setCreditStatus(status);
    } catch {
      // Fail open on the check itself — don't block the page if the
      // status endpoint has a transient error. The buttons simply won't
      // be pre-emptively disabled; the backend still enforces the real
      // limit when a request is actually submitted.
      setCreditStatus(null);
    } finally {
      setCreditLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCreditStatus();
  }, [loadCreditStatus, refreshKey]);

  const limitReached = !!creditStatus?.limitReached;
  const limitMessage =
    creditStatus?.message ??
    "You've reached your credit limit. Please clear your pending payments before submitting a new request.";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Donor Requests
          </h1>
          <p className="text-sm text-muted-foreground">
            Submit and track donor matching requests for your center.
          </p>
        </div>
        <div className="flex justify-center gap-3">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span>
                    <Button
                      onClick={() => setDialogOpen(true)}
                      disabled={creditLoading || limitReached}
                    >
                      <Plus className="mr-1 h-4 w-4" />
                      Donor Request
                    </Button>
                  </span>
                </TooltipTrigger>
                {limitReached && (
                  <TooltipContent className="max-w-xs text-xs">
                    {limitMessage}
                  </TooltipContent>
                )}
              </Tooltip>
            </TooltipProvider>

            <NewRequestDialog
              open={dialogOpen}
              onOpenChange={setDialogOpen}
              onCreated={() => setRefreshKey((k) => k + 1)}
            />
          </Dialog>
        </div>
      </div>

      {limitReached && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Credit limit reached</AlertTitle>
          <AlertDescription>{limitMessage}</AlertDescription>
        </Alert>
      )}

      <RequestListTab key={refreshKey} />
    </div>
  );
}