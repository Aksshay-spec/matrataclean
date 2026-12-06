// src/pages/PolicyPayments.tsx
//
// NEW — Admin "Policy Payments" page. Same table as the "Donor
// Requests" tab on AdminDonorRequests.tsx (src/pages/AdminDonorRequests.tsx
// -> RequestListTab), but the status-update dropdown is replaced with a
// "Policy Charge" column driven by real SafeTree API responses (payment
// links from API 2, payment/issuance status from API 3) instead of a
// manual toggle.
//
// Talks only to the new policyChargeService (/api/policy-charges) —
// does not use adminDonorRequestService.ts or its updateStatus() call,
// so nothing here can change a DonorRequest's own status.

import { Fragment, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  ShieldPlus,
  RefreshCw,
  AlertTriangle,
  Clock,
} from "lucide-react";
import { toast } from "sonner";

import {
  policyChargeService,
  type PolicyPaymentRequest,
} from "@/services/policyChargeService";
import { requestStatusLabel } from "@/lib/donorRequestStatus";
import { RequestFlowTimeline } from "@/components/donor-requests/RequestFlowTimeline";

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

export default function PolicyPayments() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<PolicyPaymentRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  const loadRequests = async () => {
    setLoading(true);
    try {
      const data = await policyChargeService.list();
      setRequests(data);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to load policy payments",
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

  const handleRefresh = async (documentRequestId: string) => {
    setRefreshingId(documentRequestId);
    try {
      const updated =
        await policyChargeService.refreshStatus(documentRequestId);
      setRequests((prev) =>
        prev.map((r) =>
          r.documentRequest?.id === documentRequestId
            ? { ...r, documentRequest: updated }
            : r,
        ),
      );
      toast.success("Policy charge status refreshed.");
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ||
          "Failed to refresh policy charge status",
      );
    } finally {
      setRefreshingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Policy Payments
          </h1>
          <p className="text-sm text-muted-foreground">
            Pay the insurance policy charge for donor requests and track real
            payment status from SafeTree.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Donor Requests</CardTitle>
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
                  <TableHead>Status</TableHead>
                  <TableHead className="w-[220px] min-w-[220px] text-center">Policy Charge</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody className="text-xs">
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
                    const isExpanded = expandedIds.has(r.id);
                    const doc = r.documentRequest;

                    return (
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
                          <TableCell>
                            <Badge
                              variant={
                                (STATUS_TONE[r.status] as any) ?? "secondary"
                              }
                            >
                              {requestStatusLabel(r.status)}
                            </Badge>
                          </TableCell>
                          <TableCell className="w-[220px] min-w-[220px] align-middle">
                            {!doc ? (
                              <div className="flex justify-center">
                                <span className="text-xs text-muted-foreground">
                                  No document request yet
                                </span>
                              </div>
                            ) : doc.policyChargePaid ? (
                              <div className="flex items-center justify-center gap-1.5 text-xs text-emerald-600">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                <span className="whitespace-nowrap">
                                  Policy Charge Paid
                                </span>
                              </div>
                            ) : doc.safetreeInsuredPersonId ? (
                              <div className="flex w-full flex-col items-center gap-2">
                                {/* Health and Life status */}
                                <div className="flex w-full flex-col items-center gap-1">
                                  <Badge
                                    variant="secondary"
                                    className="w-[180px] justify-center gap-1 text-[11px]"
                                  >
                                    <Clock className="h-3 w-3 shrink-0" />
                                    <span className="whitespace-nowrap">
                                      Health:{" "}
                                      {doc.healthPolicy.status || "Pending"}
                                    </span>
                                  </Badge>

                                  <Badge
                                    variant="secondary"
                                    className="w-[180px] justify-center gap-1 text-[11px]"
                                  >
                                    <Clock className="h-3 w-3 shrink-0" />
                                    <span className="whitespace-nowrap">
                                      Life: {doc.lifePolicy.status || "Pending"}
                                    </span>
                                  </Badge>
                                </div>

                                {/* Refresh button */}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 w-[180px] gap-1.5 text-xs"
                                  disabled={refreshingId === doc.id}
                                  onClick={() => handleRefresh(doc.id)}
                                >
                                  <RefreshCw
                                    className={`h-3 w-3 shrink-0 ${
                                      refreshingId === doc.id
                                        ? "animate-spin"
                                        : ""
                                    }`}
                                  />
                                  Refresh Status
                                </Button>
                              </div>
                            ) : doc.safetreeLastError ? (
                              <div className="flex flex-col items-center gap-2">
                                <span
                                  className="flex items-center justify-center gap-1.5 text-xs text-destructive"
                                  title={doc.safetreeLastError}
                                >
                                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                  Failed
                                </span>

                                <Button
                                  size="sm"
                                  className="h-7 w-[180px] gap-1.5 text-xs"
                                  onClick={() =>
                                    navigate(
                                      `/admin/policy-payments/${doc.id}/pay`,
                                    )
                                  }
                                >
                                  <ShieldPlus className="h-3.5 w-3.5 shrink-0" />
                                  Retry
                                </Button>
                              </div>
                            ) : (
                              <div className="flex justify-center">
                                <Button
                                  size="sm"
                                  className="h-8 w-[180px] gap-1.5 text-xs"
                                  onClick={() =>
                                    navigate(
                                      `/admin/policy-payments/${doc.id}/pay`,
                                    )
                                  }
                                >
                                  <ShieldPlus className="h-3.5 w-3.5 shrink-0" />
                                  Pay Policy Charge
                                </Button>
                              </div>
                            )}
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
      </Card>
    </div>
  );
}