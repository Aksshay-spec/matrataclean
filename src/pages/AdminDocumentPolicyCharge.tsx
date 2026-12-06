// src/pages/AdminDocumentPolicyCharge.tsx
//
// NEW — Admin "Pay Policy Charge" page, reached from PolicyPayments.tsx.
// Shows the nominee form directly — no "pay on our platform / already
// paid" choice. The nominee inputs are pre-filled from the nominee details
// captured on the donor form (incl. "Mark spouse as nominee"), and every
// one of them stays editable. Submitting it calls SafeTree API 1 (token) + API 2
// (create policy proposal) and shows the returned Health/Life payment
// links to share with the donor. A "Refresh Status" button (and a
// backend cron) then poll SafeTree API 3 until both policies are
// "Issued", at which point the request flips to Policy Charge Paid.
//
// This is intentionally a separate page/component from
// src/pages/center/DocumentPolicyCharge.tsx, which drives the
// unrelated, heavier SafeTree insurance-issuance flow for centers.
// Keeping them separate is what lets this feature ship without
// touching that flow — or its DB columns — at all.

import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Loader2,
  CheckCircle2,
  ArrowLeft,
  RefreshCw,
  AlertTriangle,
  ExternalLink,
  Copy,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

import {
  policyChargeService,
  type PolicyChargeNomineeInput,
  type PolicyPaymentDocumentRequest,
  type PolicyPaymentDonor,
} from "@/services/policyChargeService";

interface NomineeFormState {
  nomineeName: string;
  nomineeRelation: string;
  nomineeDob: string;
  nomineeGender: "Male" | "Female" | "Other" | "";
  pinCode: string;
}

const EMPTY_NOMINEE: NomineeFormState = {
  nomineeName: "",
  nomineeRelation: "",
  nomineeDob: "",
  nomineeGender: "",
  pinCode: "",
};

function asGender(v?: string | null): NomineeFormState["nomineeGender"] {
  return v === "Male" || v === "Female" || v === "Other" ? v : "";
}

// Builds the initial nominee form values from the donor record:
//  1. whatever nominee details were saved on the donor form, else
//  2. for donors created before those fields existed but flagged
//     "spouse is nominee": the spouse's name (+ Husband / Male).
function nomineeFromDonor(
  donor?: PolicyPaymentDonor | null,
): NomineeFormState {
  if (!donor) return EMPTY_NOMINEE;

  const state: NomineeFormState = {
    nomineeName: donor.nomineeName ?? "",
    nomineeRelation: donor.nomineeRelation ?? "",
    nomineeDob: donor.nomineeDob ?? "",
    nomineeGender: asGender(donor.nomineeGender),
    pinCode: donor.nomineePinCode ?? "",
  };

  if (donor.isSpouseNominee && donor.spouseName) {
    if (!state.nomineeName) state.nomineeName = donor.spouseName;
    if (!state.nomineeRelation) state.nomineeRelation = "Husband";
    if (!state.nomineeGender) state.nomineeGender = "Male";
  }

  return state;
}

function NomineeForm({
  donor,
  onSubmit,
  submitting,
}: {
  donor?: PolicyPaymentDonor | null;
  onSubmit: (values: PolicyChargeNomineeInput) => void;
  submitting: boolean;
}) {
  const [values, setValues] = useState<NomineeFormState>(() =>
    nomineeFromDonor(donor),
  );

  // The form is only rendered once the request (and so the donor) has
  // loaded, so the initial state above already carries the pre-filled
  // values. These flags just drive the small explanatory note below.
  const spouseAutoFilled = Boolean(donor?.isSpouseNominee);
  const hasSavedNominee = Boolean(
    donor?.nomineeName ||
      donor?.nomineeRelation ||
      donor?.nomineeDob ||
      donor?.nomineeGender ||
      donor?.nomineePinCode,
  );

  const canSubmit =
    values.nomineeName.trim() &&
    values.nomineeRelation.trim() &&
    /^\d{4}-\d{2}-\d{2}$/.test(values.nomineeDob) &&
    values.nomineeGender &&
    /^\d{6}$/.test(values.pinCode);

  return (
    <div className="space-y-3 rounded-md border p-4">
      <p className="text-sm font-medium">Nominee Details</p>
      <p className="text-xs text-muted-foreground">
        Fill in the nominee information to generate the policy payment links.
      </p>
      {(spouseAutoFilled || hasSavedNominee) && (
        <p className="rounded-md bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
          {spouseAutoFilled
            ? "The spouse was marked as nominee when this donor was added, so these details are pre-filled. "
            : "These details were entered when this donor was added. "}
          You can edit any of them before generating the links.
        </p>
      )}

      <div className="space-y-1.5">
        <Label>Nominee Name</Label>
        <Input
          value={values.nomineeName}
          onChange={(e) =>
            setValues((v) => ({ ...v, nomineeName: e.target.value }))
          }
          placeholder="Full name"
        />
      </div>

      <div className="space-y-1.5">
        <Label>Relation to Donor</Label>
        <Input
          value={values.nomineeRelation}
          onChange={(e) =>
            setValues((v) => ({ ...v, nomineeRelation: e.target.value }))
          }
          placeholder="e.g. Husband, Father"
        />
      </div>

      <div className="space-y-1.5">
        <Label>Nominee Date of Birth</Label>
        <Input
          type="date"
          value={values.nomineeDob}
          onChange={(e) =>
            setValues((v) => ({ ...v, nomineeDob: e.target.value }))
          }
        />
      </div>

      <div className="space-y-1.5">
        <Label>Nominee Gender</Label>
        <Select
          value={values.nomineeGender}
          onValueChange={(val) =>
            setValues((v) => ({ ...v, nomineeGender: val as any }))
          }
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select gender" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="Male">Male</SelectItem>
            <SelectItem value="Female">Female</SelectItem>
            <SelectItem value="Other">Other</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <Label>Permanent Address PIN Code</Label>
        <Input
          inputMode="numeric"
          maxLength={6}
          value={values.pinCode}
          onChange={(e) =>
            setValues((v) => ({
              ...v,
              pinCode: e.target.value.replace(/\D/g, "").slice(0, 6),
            }))
          }
          placeholder="6-digit PIN"
        />
      </div>

      <Button
        className="bg-primary text-black hover:text-white w-full"
        disabled={!canSubmit || submitting}
        onClick={() =>
          values.nomineeGender &&
          onSubmit({ ...values, nomineeGender: values.nomineeGender })
        }
      >
        {submitting ? "Generating payment links..." : "Generate Policy Payment Links"}
      </Button>
    </div>
  );
}

function copyToClipboard(text: string) {
  navigator.clipboard
    .writeText(text)
    .then(() => toast.success("Link copied"))
    .catch(() => toast.error("Couldn't copy link"));
}

function PaymentLinkRow({ label, link }: { label: string; link: string | null }) {
  if (!link) return null;
  return (
    <div className="flex items-center justify-between gap-2 rounded-md border p-3">
      <div className="min-w-0">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <p className="truncate text-sm">{link}</p>
      </div>
      <div className="flex shrink-0 gap-1">
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8"
          onClick={() => copyToClipboard(link)}
        >
          <Copy className="h-3.5 w-3.5" />
        </Button>
        <Button size="icon" variant="ghost" className="h-8 w-8" asChild>
          <a href={link} target="_blank" rel="noreferrer">
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </Button>
      </div>
    </div>
  );
}

export default function AdminDocumentPolicyCharge() {
  const { documentRequestId } = useParams<{ documentRequestId: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState<PolicyPaymentDocumentRequest | null>(
    null,
  );
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (!documentRequestId) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      try {
        const existing =
          await policyChargeService.getDocumentRequestForPayment(
            documentRequestId,
          );
        if (cancelled) return;

        if (!existing) {
          toast.error("We couldn't find that document request.");
          navigate("/admin/policy-payments", { replace: true });
          return;
        }

        setRequest(existing);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [documentRequestId, navigate]);

  const handleSubmit = async (nominee: PolicyChargeNomineeInput) => {
    if (!documentRequestId) return;
    setSubmitting(true);
    try {
      const updated = await policyChargeService.initiate(
        documentRequestId,
        nominee,
      );
      setRequest(updated);
      toast.success("Payment links generated. Share them with the donor.");
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to generate policy payment links";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRefresh = async () => {
    if (!documentRequestId) return;
    setRefreshing(true);
    try {
      const updated = await policyChargeService.refreshStatus(documentRequestId);
      setRequest(updated);
      if (updated.policyChargePaid) {
        toast.success("Policy charge paid — both policies issued!");
      } else {
        toast.info("Status refreshed — still awaiting payment.");
      }
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || "Failed to refresh policy status",
      );
    } finally {
      setRefreshing(false);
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

  const hasProposal = !!request.safetreeInsuredPersonId;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 text-muted-foreground"
        onClick={() => navigate("/admin/policy-payments")}
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Policy Payments
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>Pay Policy Charge</CardTitle>
          <CardDescription>
            {request.policyChargePaid
              ? "This request's policy charge has been paid — both policies are issued."
              : hasProposal
                ? "Payment links have been generated. Share them with the donor, then refresh status once they've paid."
                : "Fill in the nominee details below to generate the policy payment links."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {request.policyChargePaid ? (
            <>
              <p className="flex items-center gap-1.5 text-sm text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
                Policy Charge Paid
              </p>
              <div className="grid grid-cols-1 gap-2 text-sm">
                <div className="rounded-md border p-3">
                  <p className="mb-1 font-medium">Health Policy</p>
                  <p className="text-muted-foreground">
                    {request.healthPolicy.policyNo || "—"} ·{" "}
                    {request.healthPolicy.status}
                  </p>
                </div>
                <div className="rounded-md border p-3">
                  <p className="mb-1 font-medium">Life Policy</p>
                  <p className="text-muted-foreground">
                    {request.lifePolicy.policyNo || "—"} ·{" "}
                    {request.lifePolicy.status}
                  </p>
                </div>
              </div>
            </>
          ) : hasProposal ? (
            <>
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  Health: {request.healthPolicy.status || "Pending"}
                </Badge>
                <Badge variant="secondary">
                  Life: {request.lifePolicy.status || "Pending"}
                </Badge>
              </div>

              <PaymentLinkRow
                label="Health Payment Link"
                link={request.healthPaymentLink}
              />
              <PaymentLinkRow
                label="Life Payment Link"
                link={request.lifePaymentLink}
              />

              {request.safetreeLastError && (
                <p className="flex items-start gap-1.5 text-xs text-destructive">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  {request.safetreeLastError}
                </p>
              )}

              <Button
                variant="outline"
                className="w-full gap-1.5"
                disabled={refreshing}
                onClick={handleRefresh}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Refreshing..." : "Refresh Status"}
              </Button>
            </>
          ) : (
            <>
              <div className="rounded-md border p-4">
                <p className="text-sm text-muted-foreground">Donor</p>
                <p className="font-medium">
                  {request.donor?.fullName ?? "—"}
                  {request.donor?.displayCode ? ` (${request.donor.displayCode})` : ""}
                </p>
              </div>
              <NomineeForm
                donor={request.donor}
                onSubmit={handleSubmit}
                submitting={submitting}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}