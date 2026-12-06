// frontend/src/components/center/PaymentBillHistoryDialog.tsx
import { Loader2, CheckCircle2, Clock3, XCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type PaymentEntry = {
  id: string;
  type: "PLATFORM" | "POLICY";
  amount: string | number;
  cfOrderId?: string | null;
  status: "INITIATED" | "PAID" | "FAILED";
  createdAt: string;
  paidAt?: string | null;
};

export type PaymentBillDetail = {
  displayCode: string;
  status: string;
  platformChargeAmount: string | number;
  policyChargeAmount: string | number;
  platformChargePaid: boolean;
  policyChargePaid: boolean;
  policySource?: "PLATFORM" | "SELF_UPLOADED" | null;
  policyId?: string | null;
  policyDocumentStatus?: "PENDING" | "APPROVED" | "REJECTED" | null;
  donor?: {
    fullName: string;
    displayCode: string;
    aadhaarNumber?: string | null;
  } | null;
  center?: { centerName: string; displayCode: string } | null;
  payments: PaymentEntry[];
};

const PAY_STATUS_TONE: Record<string, string> = {
  INITIATED: "secondary",
  PAID: "default",
  FAILED: "destructive",
};

const formatAmount = (value?: string | number) => {
  const n = typeof value === "string" ? parseFloat(value) : value;
  if (n === undefined || n === null || Number.isNaN(n)) return "—";
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
};

const formatDateTime = (value?: string | null) => {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

function ChargeStatusRow({
  label,
  amount,
  paid,
}: {
  label: string;
  amount: string | number;
  paid: boolean;
}) {
  return (
    <div className="flex items-center justify-between rounded-md border p-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">
          {paid ? "Paid" : "Not yet paid"}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <p className="text-sm font-semibold">{formatAmount(amount)}</p>
        {paid ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
        ) : (
          <Clock3 className="h-4 w-4 text-amber-500" />
        )}
      </div>
    </div>
  );
}

interface PaymentBillHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  loading: boolean;
  detail: PaymentBillDetail | null;
  showCenter?: boolean;
}

export function PaymentBillHistoryDialog({
  open,
  onOpenChange,
  loading,
  detail,
  showCenter,
}: PaymentBillHistoryDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Payment & Bill History</DialogTitle>
          <DialogDescription>
            {detail
              ? `Request ${detail.displayCode}${
                  detail.donor ? ` — ${detail.donor.fullName}` : ""
                }`
              : "Loading request details..."}
          </DialogDescription>
        </DialogHeader>

        {loading || !detail ? (
          <div className="flex flex-col items-center justify-center gap-2 py-10">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Loading history...</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Request & Donor identification */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Request Code</p>
                <p className="text-sm font-mono font-medium">
                  {detail.displayCode}
                </p>
              </div>
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Donor</p>
                <p className="text-sm font-medium">
                  {detail.donor?.fullName ?? "—"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Aadhaar</p>
                <p className="font-mono text-sm">
                  {detail.donor?.aadhaarNumber ?? "—"}
                </p>
              </div>
            </div>

            {showCenter && detail.center && (
              <div className="rounded-md border p-3">
                <p className="text-xs text-muted-foreground">Center</p>
                <p className="text-sm font-medium">
                  {detail.center.centerName} ({detail.center.displayCode})
                </p>
              </div>
            )}

            <div className="space-y-2">
              <ChargeStatusRow
                label="Platform Charge"
                amount={detail.platformChargeAmount}
                paid={detail.platformChargePaid}
              />
              <ChargeStatusRow
                label="Policy Charge"
                amount={detail.policyChargeAmount}
                paid={detail.policyChargePaid}
              />
            </div>

            {detail.policySource === "SELF_UPLOADED" && (
              <div className="rounded-md border p-3 text-sm">
                <p className="text-xs text-muted-foreground">
                  Self-uploaded policy document
                </p>
                <div className="mt-1 flex items-center gap-2">
                  <Badge
                    variant={
                      detail.policyDocumentStatus === "APPROVED"
                        ? "default"
                        : detail.policyDocumentStatus === "REJECTED"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {detail.policyDocumentStatus ?? "—"}
                  </Badge>
                  {detail.policyId && (
                    <span className="text-xs text-muted-foreground">
                      Policy ID: {detail.policyId}
                    </span>
                  )}
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-sm font-medium">Transaction History</p>
              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detail.payments.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={4}
                          className="py-6 text-center text-xs text-muted-foreground"
                        >
                          No payment attempts recorded yet.
                        </TableCell>
                      </TableRow>
                    ) : (
                      detail.payments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="text-xs">
                            {p.type === "PLATFORM" ? "Platform" : "Policy"}
                          </TableCell>
                          <TableCell className="text-xs">
                            {formatAmount(p.amount)}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant={(PAY_STATUS_TONE[p.status] as any) ?? "secondary"}
                              className="gap-1 text-[10px]"
                            >
                              {p.status === "PAID" && (
                                <CheckCircle2 className="h-3 w-3" />
                              )}
                              {p.status === "FAILED" && (
                                <XCircle className="h-3 w-3" />
                              )}
                              {p.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {formatDateTime(p.paidAt ?? p.createdAt)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}