// frontend/src/pages/PaymentsAndBills.tsx
import { useCallback, useEffect, useState } from "react";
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
import { Eye } from "lucide-react";
import { toast } from "sonner";

import {
  documentRequestService,
  type DocumentRequest,
  type DocumentRequestWithPayments,
} from "@/services/adminDonorRequestService";
import {
  PaymentBillHistoryDialog,
  type PaymentBillDetail,
} from "@/components/admin/PaymentBillHistoryDialog";

const formatAmount = (value?: string | number) => {
  const n = typeof value === "string" ? parseFloat(value) : value;
  if (n === undefined || n === null || Number.isNaN(n)) return "—";
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
};

const totalAmount = (r: DocumentRequest) => {
  const p =
    typeof r.platformChargeAmount === "string"
      ? parseFloat(r.platformChargeAmount)
      : (r.platformChargeAmount ?? 0);
  const q =
    typeof r.policyChargeAmount === "string"
      ? parseFloat(r.policyChargeAmount)
      : (r.policyChargeAmount ?? 0);
  return (p || 0) + (q || 0);
};

const paymentLabel = (r: DocumentRequest) => {
  if (r.platformChargePaid && r.policyChargePaid) return "Fully Paid";
  if (r.platformChargePaid) return "Platform Paid";
  return "Not Started";
};

// NEW — colors the payment-status Badge based on the label text itself.
const paymentStatusClass = (label: string) => {
  switch (label) {
    case "Fully Paid":
    case "Paid":
      return "bg-primary text-black hover:bg-primary";
    case "Platform Paid":
      return "bg-yellow-400 text-black hover:bg-yellow-400";
    case "Not Started":
      return "bg-red-500 text-white hover:bg-red-500";
    default:
      return "";
  }
};

export default function AdminPaymentsAndBills() {
  const [requests, setRequests] = useState<DocumentRequest[]>([]);
  const [loading, setLoading] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detail, setDetail] = useState<PaymentBillDetail | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await documentRequestService.getAll();
      setRequests(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const onView = async (id: string) => {
    setDialogOpen(true);
    setDetailLoading(true);
    setDetail(null);
    try {
      const full: DocumentRequestWithPayments =
        await documentRequestService.getPaymentHistory(id);
      setDetail(full);
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to load history";
      toast.error(msg);
      setDialogOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Payments & Bills
        </h1>
        <p className="text-sm text-muted-foreground">
          Platform and policy charge history across all centers.
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Billing History</CardTitle>
          <Badge variant="secondary">
            {requests.length} result{requests.length === 1 ? "" : "s"}
          </Badge>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Request Code</TableHead>
                  <TableHead>Center</TableHead>
                  <TableHead>Donor</TableHead>
                  <TableHead>Total Amount</TableHead>
                  <TableHead>Payment Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-muted-foreground"
                    >
                      Loading...
                    </TableCell>
                  </TableRow>
                ) : requests.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="py-10 text-center text-muted-foreground"
                    >
                      No billing records yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  requests.map((r) => {
                    const label = paymentLabel(r);
                    return (
                      <TableRow key={r.id}>
                        <TableCell className="font-mono text-xs">
                          {r.displayCode}
                        </TableCell>
                        <TableCell className="text-xs">
                          {(r as any).center?.centerName ?? "—"}
                        </TableCell>
                        <TableCell>{r.donor?.fullName ?? "—"}</TableCell>
                        <TableCell>{formatAmount(totalAmount(r))}</TableCell>
                        <TableCell>
                          <Badge className={paymentStatusClass(label)}>
                            {label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                            onClick={() => onView(r.id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <PaymentBillHistoryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        loading={detailLoading}
        detail={detail}
        showCenter
      />
    </div>
  );
}