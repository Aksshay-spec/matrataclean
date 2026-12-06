// frontend/src/pages/center/DocumentPlatformCharge.tsx
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2, CheckCircle2, ArrowLeft } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

import {
  requestDocumentService,
  type DocumentRequest,
} from "@/services/center/requestDocumentService";
import { getCashfree } from "@/lib/cashfree";

const formatAmount = (value?: string | number) => {
  const n = typeof value === "string" ? parseFloat(value) : value;
  if (n === undefined || n === null || Number.isNaN(n)) return "—";
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
};

export default function DocumentPlatformCharge() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [paying, setPaying] = useState(false);

  // Policy charge is no longer collected from the center — SafeTree
  // premium payments happen on the donor's side via the payment links.
  // Paying the platform charge is the ONLY step here now, so once it's
  // paid (status flips straight to "COMPLETED" on the backend) we just
  // send the center to the success page — no policy-charge step, no
  // choice to make.
  const routeForResolvedRequest = (current: DocumentRequest): string | null => {
    if (current.status === "COMPLETED") {
      return `/center/donor-requests/document/${id}/success`;
    }
    return null;
  };

  useEffect(() => {
    if (!id) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const existing = await requestDocumentService.getById(id);
        if (cancelled) return;

        if (!existing) {
          toast.error("We couldn't find that document request.");
          navigate("/center/donor-requests", { replace: true });
          return;
        }

        let current = existing;

        if (!current.platformChargePaid) {
          try {
            current = await requestDocumentService.confirmPlatformCharge(id);
          } catch {
            // Nothing confirmed yet — fine, we'll just show the pay button.
          }
        }

        if (cancelled) return;

        const nextRoute = routeForResolvedRequest(current);
        if (nextRoute) {
          navigate(nextRoute, { replace: true });
          return;
        }

        setRequest(current);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  const payPlatformCharge = async () => {
    if (!id) return;
    setPaying(true);
    try {
      // Point Cashfree's post-payment browser redirect at a backend route,
      // not this SPA page directly. That backend route (mounted publicly,
      // outside auth) verifies the payment against Cashfree server-side
      // and 302-redirects the browser to the right frontend page itself —
      // so confirmation no longer depends on this React page having
      // successfully loaded first. See requestDocumentReturn.routes.ts.
      const returnUrl = `${
        import.meta.env.VITE_API_BASE_URL
      }/api/request-documents/${id}/platform-charge/return`;
      const { paymentSessionId } =
        await requestDocumentService.initiatePlatformCharge(id, returnUrl);

      const cashfree = await getCashfree();
      const result = await cashfree.checkout({
        paymentSessionId,
        redirectTarget: "_self",
      });

      if (result?.error) {
        throw new Error(
          (result.error as { message?: string })?.message ||
            "Payment was not completed.",
        );
      }

      const updated = await requestDocumentService.confirmPlatformCharge(id);
      if (updated.platformChargePaid) {
        toast.success("Platform charge paid successfully.");
        // Platform charge is the only step now — the request is already
        // COMPLETED on the backend, so go straight to the success page
        // (View/Download only ever show once status is COMPLETED).
        navigate(`/center/donor-requests/document/${id}/success`, {
          replace: true,
        });
      } else {
        toast.error("We couldn't confirm the payment yet. Please try again.");
        setRequest(updated);
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || "Payment failed";
      toast.error(msg);
    } finally {
      setPaying(false);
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

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 text-muted-foreground"
        onClick={() => navigate("/center/donor-requests")}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Donor Requests
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>Platform Charge</CardTitle>
          <CardDescription>
            Complete the platform charge to finish this document request.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md border p-4">
            <p className="text-sm text-muted-foreground">Donor</p>
            <p className="font-medium">
              {request.donor?.fullName} ({request.donor?.displayCode})
            </p>
          </div>

          <div className="rounded-md border p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Platform Charge</p>
                <p className="text-xs text-muted-foreground">
                  One-time platform service fee
                </p>
              </div>
              <p className="text-lg font-semibold">
                {formatAmount(request.platformChargeAmount)}
              </p>
            </div>

            <div className="mt-3">
              {request.platformChargePaid ? (
                <p className="flex items-center gap-1.5 text-sm text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" />
                  Platform charge paid
                </p>
              ) : (
                <Button
                  className="bg-primary text-black hover:text-white w-full"
                  onClick={payPlatformCharge}
                  disabled={paying}
                >
                  {paying
                    ? "Processing payment..."
                    : `Pay Platform Charge ${formatAmount(request.platformChargeAmount)}`}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}