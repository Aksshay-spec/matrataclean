// frontend/src/pages/center/CenterBillsAndInvoices.tsx
//
// Renamed from CenterPaymentsAndBills.tsx. Same UnPaid/Paid tabs and
// Invoice behavior as the Admin "Bills & Invoices" page, scoped to the
// logged-in center only (the backend already filters
// GET /request-documents to the center's own records for CENTER users).
//
// FIXED — the Invoice gate now checks the donor's most recent
// DonorRequest status (donor.requestStatus, e.g. "PICKED_UP"), not the
// donor's own `status` field. "PICKED_UP" lives on RequestStatus (the
// center → admin matching request lifecycle), not on DonorStatus.
//
// NEW — unpaid rows now also get a "Pay Now" button. It's the exact same
// destination as the "Request For Document" flow on DonorRequests.tsx:
// both just navigate to /center/donor-requests/document/:id/platform-charge
// for this DocumentRequest's own id. DocumentPlatformCharge.tsx already
// loads the request by id and picks up wherever it's at (unpaid ->
// shows the Pay button; already paid -> redirects past this step) —
// so this page and DonorRequests.tsx are just two doors into the same
// payment flow, nothing new to build on the payment side.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Eye, FileText, CreditCard } from "lucide-react";
import { toast } from "sonner";

import {
  requestDocumentService,
  type DocumentRequest,
} from "@/services/center/requestDocumentService";
import { InvoicePreviewDialog } from "@/components/InvoicePreviewDialog";
import { downloadInvoicePdf } from "@/lib/invoice";

const formatAmount = (value?: string | number) => {
  const n = typeof value === "string" ? parseFloat(value) : value;
  if (n === undefined || n === null || Number.isNaN(n)) return "—";
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
};

// Centers are only ever charged the platform fee — policy charges are no
// longer collected on the center side (the donor pays SafeTree directly).
const totalAmount = (r: DocumentRequest) => {
  const p =
    typeof r.platformChargeAmount === "string"
      ? parseFloat(r.platformChargeAmount)
      : (r.platformChargeAmount ?? 0);
  return p || 0;
};

const paymentLabel = (r: DocumentRequest) =>
  r.platformChargePaid ? "Paid" : "Not Started";

// NEW — colors the payment-status Badge based on the label text itself
// (not r.status, which is a different, unrelated lifecycle field).
const paymentStatusClass = (label: string) => {
  switch (label) {
    case "Paid":
    case "Fully Paid":
      return "bg-primary text-black hover:bg-primary";
    case "Platform Paid":
      return "bg-yellow-400 text-black hover:bg-yellow-400";
    case "Not Started":
      return "bg-red-500 text-white hover:bg-red-500";
    default:
      return "";
  }
};

// CHANGED — gated on the donor's DonorRequest status (RequestStatus
// enum: REQUESTED, PENDING, APPROVED, DOCUMENT_CREATION, PICKED_UP,
// ASSIGNED, IN_PROCESS, COMPLETED, REJECTED, CANCELLED), not on the
// donor's own status. Once the request has reached DOCUMENT_CREATION
// (or moved on past it in the normal flow), the invoice becomes
// available — DOCUMENT_CREATION is now the transition that actually
// creates the DocumentRequest row this page reads from (moved here
// from PICKED_UP, which is now purely informational and comes after
// DOCUMENT_CREATION in the flow).
const REQUEST_PICKED_UP_OR_LATER = new Set([
  "DOCUMENT_CREATION",
  "PICKED_UP",
  "ASSIGNED",
  "IN_PROCESS",
  "COMPLETED",
]);

const isRequestPickedUp = (r: DocumentRequest) => {
  const status = r.donor?.requestStatus;
  return typeof status === "string" && REQUEST_PICKED_UP_OR_LATER.has(status);
};

export default function CenterBillsAndInvoices() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<DocumentRequest[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"unpaid" | "paid">("unpaid");
  const [invoiceLoadingId, setInvoiceLoadingId] = useState<string | null>(null);

  // CHANGED — "View" now previews the same invoice PDF as the "Invoice"
  // button (see InvoicePreviewDialog) instead of the payment-history dialog.
  const [viewOpen, setViewOpen] = useState(false);
  const [viewTarget, setViewTarget] = useState<{
    id: string;
    code: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await requestDocumentService.getAll();
      setRequests(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const unpaidRequests = useMemo(
    () => requests.filter((r) => !r.platformChargePaid),
    [requests],
  );
  const paidRequests = useMemo(
    () => requests.filter((r) => r.platformChargePaid),
    [requests],
  );

  const onView = (r: DocumentRequest) => {
    setViewTarget({ id: r.id, code: r.displayCode });
    setViewOpen(true);
  };

  // CHANGED — downloads the server-generated ART Bank invoice PDF
  // (Matrata letterhead + logo, payment mode included) instead of
  // opening the old browser print window.
  const onInvoice = async (r: DocumentRequest) => {
    setInvoiceLoadingId(r.id);
    try {
      await downloadInvoicePdf(r.id, r.displayCode);
    } catch (err: any) {
      toast.error(err?.message || "Failed to generate invoice");
    } finally {
      setInvoiceLoadingId(null);
    }
  }; 

  // CHANGED — "Pay Now" no longer jumps straight to the Cashfree
  // platform-charge page. It now opens the new pre-payment gate
  // (DocumentPlatformChargeGate.tsx) first, which shows whether this
  // center's agreed price includes the policy charge and its credit
  // limit standing, then lets the center choose between using its
  // credit limit or paying the platform charge directly. That page
  // itself forwards to .../platform-charge when "Pay Directly" is
  // chosen (or immediately, if this request is already resolved).
  const onPayNow = (r: DocumentRequest) => {
    navigate(`/center/donor-requests/document/${r.id}/platform-charge-gate`);
  };

  const renderTable = (
    list: DocumentRequest[],
    gateInvoiceByPickup: boolean,
  ) => (
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Request Code</TableHead>
            <TableHead>Donor</TableHead>
            <TableHead>Donor Aadhaar</TableHead>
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
          ) : list.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={7}
                className="py-10 text-center text-muted-foreground"
              >
                No billing records here.
              </TableCell>
            </TableRow>
          ) : (
            list.map((r) => {
              const pickedUp = isRequestPickedUp(r);
              const invoiceEnabled = gateInvoiceByPickup ? pickedUp : true;
              const label = paymentLabel(r);

              return (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs">
                    {r.displayCode}
                  </TableCell>
                  <TableCell>{r.donor?.fullName ?? "—"}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {r.donor?.aadhaarNumber ?? "—"}
                  </TableCell>
                  <TableCell>{formatAmount(totalAmount(r))}</TableCell>
                  <TableCell>
                    <Badge className={paymentStatusClass(label)}>{label}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(r.createdAt).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {!r.platformChargePaid && (
                        <Button
                          size="sm"
                          className="h-8 gap-1.5 text-xs bg-primary text-black hover:text-white"
                          onClick={() => onPayNow(r)}
                        >
                          <CreditCard className="h-3.5 w-3.5" />
                          Pay Now
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 text-xs"
                        onClick={() => onView(r)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-8 gap-1.5 text-xs"
                        disabled={!invoiceEnabled || invoiceLoadingId === r.id}
                        title={
                          !invoiceEnabled
                            ? "Invoice available once the donor's request is marked Picked Up"
                            : undefined
                        }
                        onClick={() => onInvoice(r)}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {invoiceLoadingId === r.id ? "Preparing..." : "Invoice"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Bills & Invoices
        </h1>
        <p className="text-sm text-muted-foreground">
          Track platform charges for your document requests.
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
          <Tabs
            value={tab}
            onValueChange={(v) => setTab(v as "unpaid" | "paid")}
          >
            <TabsList>
              <TabsTrigger value="unpaid" className="gap-1.5">
                UnPaid
                <Badge variant="secondary" className="ml-1">
                  {unpaidRequests.length}
                </Badge>
              </TabsTrigger>
              <TabsTrigger value="paid" className="gap-1.5">
                Paid
                <Badge variant="secondary" className="ml-1">
                  {paidRequests.length}
                </Badge>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="unpaid" className="mt-4">
              {renderTable(unpaidRequests, true)}
            </TabsContent>
            <TabsContent value="paid" className="mt-4">
              {renderTable(paidRequests, false)}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      <InvoicePreviewDialog
        open={viewOpen}
        onOpenChange={setViewOpen}
        documentRequestId={viewTarget?.id ?? null}
        requestCode={viewTarget?.code ?? null}
      />
    </div>
  );
}