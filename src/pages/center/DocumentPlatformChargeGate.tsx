// frontend/src/pages/center/DocumentPlatformChargeGate.tsx
//
// NEW — sits in front of DocumentPlatformCharge.tsx. Reached from the
// "Pay Now" button on CenterBillsAndInvoices.tsx (and can be reached
// again any time the same unpaid DocumentRequest is revisited).
//
// Shows:
//   - Whether this center's BusinessRule.agreedPriceIncludesPolicy is
//     true ("Policy charge is included") or false ("Policy charge is
//     not included").
//   - "Assigned Credit Limit" (BusinessRule.creditLimit) and
//     "Available Credit Limit" (creditLimit - pendingCount), both from
//     GET /credit-limit/status.
//   - Two choices:
//       "Use Credit Limit"            -> defers the platform charge,
//                                          then goes to /center/donor-requests
//       "Pay Platform Charge Directly" -> the existing Cashfree flow
//                                          at .../platform-charge
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2, ArrowLeft, ShieldCheck, ShieldOff, Wallet, CreditCard } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

import {
  requestDocumentService,
  type DocumentRequest,
} from "@/services/center/requestDocumentService";
import {
  creditLimitService,
  type CreditLimitStatus,
} from "@/services/center/creditLimitService";

export default function DocumentPlatformChargeGate() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [credit, setCredit] = useState<CreditLimitStatus | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const [existing, creditStatus] = await Promise.all([
          requestDocumentService.getById(id),
          creditLimitService.getStatus(),
        ]);
        if (cancelled) return;

        if (!existing) {
          toast.error("We couldn't find that document request.");
          navigate("/center/donor-requests", { replace: true });
          return;
        }

        // Already fully paid — nothing to gate, send straight through
        // to the platform-charge page, which itself redirects on to
        // the success page for a COMPLETED request.
        if (existing.platformChargePaid) {
          navigate(`/center/donor-requests/document/${id}/platform-charge`, {
            replace: true,
          });
          return;
        }

        // FIXED — previously, a request that had already been deferred
        // via "Use Credit Limit" (paidUsingCredit=true) was
        // auto-redirected straight to /center/donor-requests, bypassing
        // this page entirely. Since paidUsingCredit doesn't actually
        // mark the platform charge as paid, such a request stays in
        // the "unpaid" list on Bills & Invoices and keeps its "Pay Now"
        // button — so clicking it must always land here on the gate
        // page (letting the center see its credit standing and still
        // choose "Pay Platform Charge Directly" if it wants), not
        // bounce away. This is also what let a center that had fully
        // used its credit limit never even see this page again.
        setRequest(existing);
        setCredit(creditStatus);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  const payDirectly = () => {
    if (!id) return;
    navigate(`/center/donor-requests/document/${id}/platform-charge`);
  };

  const useCreditLimit = async () => {
    if (!id) return;
    setSubmitting(true);
    try {
      await requestDocumentService.useCreditForPlatformCharge(id);
      toast.success("Platform charge will be paid using your credit limit.");
      navigate("/center/donor-requests");
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Couldn't use credit limit for this request.";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        <p className="text-sm text-muted-foreground">Loading request...</p>
      </div>
    );
  }

  if (!request) return null;

  const policyIncluded = !!credit?.agreedPriceIncludesPolicy;
  const assignedCreditLimit = credit?.creditLimit ?? null;
  const availableCreditLimit = credit?.availableCreditLimit ?? null;
  const hasCreditLimit = assignedCreditLimit !== null && assignedCreditLimit > 0;
  // NEW — this specific request already deferred to credit on an
  // earlier visit to this page. It already counts toward
  // availableCreditLimit above, so no further slot needs to be free
  // for it — only block the button for genuinely *new* credit usage.
  const alreadyUsingCredit = !!request.paidUsingCredit;
  const creditAvailable =
    alreadyUsingCredit || (hasCreditLimit && (availableCreditLimit ?? 0) > 0);

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 text-muted-foreground"
        onClick={() => navigate("/center/bills-invoices")}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Bills & Invoices
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>Before You Pay</CardTitle>
          <CardDescription>
            {request.donor?.fullName} ({request.donor?.displayCode})
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Policy charge inclusion */}
          <div className="flex items-center justify-between rounded-md border p-4">
            <div className="flex items-center gap-2">
              {policyIncluded ? (
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              ) : (
                <ShieldOff className="h-5 w-5 text-amber-500" />
              )}
              <div>
                <p className="text-sm font-medium">
                  {policyIncluded
                    ? "Policy charge is included"
                    : "Policy charge is not included"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {policyIncluded
                    ? "Your agreed price already covers the policy charge."
                    : "You'll need to arrange/upload the policy document separately."}
                </p>
              </div>
            </div>
          </div>

          {/* Credit limit summary */}
          <div className="rounded-md border p-4">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-muted-foreground" />
              <p className="text-sm font-medium">Credit Limit</p>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 text-center">
              <div className="rounded-md bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">
                  Assigned Credit Limit
                </p>
                <p className="text-lg font-semibold">
                  {assignedCreditLimit ?? "—"}
                </p>
              </div>
              <div className="rounded-md bg-muted/50 p-3">
                <p className="text-xs text-muted-foreground">
                  Available Credit Limit
                </p>
                <p className="text-lg font-semibold">
                  {availableCreditLimit ?? "—"}
                </p>
              </div>
            </div>

            {!hasCreditLimit && (
              <p className="mt-3 text-xs text-muted-foreground">
                No credit limit has been configured for your center — pay the
                platform charge directly to continue.
              </p>
            )}
            {alreadyUsingCredit && (
              <Badge className="mt-3 bg-amber-400 text-black hover:bg-amber-400">
                Already using credit for this request
              </Badge>
            )}
            {!alreadyUsingCredit && hasCreditLimit && !creditAvailable && (
              <Badge variant="destructive" className="mt-3">
                Credit limit fully used
              </Badge>
            )}
          </div>

          {/* Two options */}
          <div className="space-y-2">
            <Button
              className="w-full gap-1.5 bg-primary text-black hover:text-white"
              onClick={useCreditLimit}
              disabled={submitting || !creditAvailable || alreadyUsingCredit}
              title={
                alreadyUsingCredit
                  ? "This request is already using your credit limit"
                  : !creditAvailable
                    ? "No credit limit available for this request"
                    : undefined
              }
            >
              <Wallet className="h-4 w-4" />
              {alreadyUsingCredit
                ? "Already Using Credit"
                : submitting
                  ? "Please wait..."
                  : "Use Credit Limit"}
            </Button>
            <Button
              variant="outline"
              className="w-full gap-1.5"
              onClick={payDirectly}
              disabled={submitting}
            >
              <CreditCard className="h-4 w-4" />
              Pay Platform Charge Directly
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}