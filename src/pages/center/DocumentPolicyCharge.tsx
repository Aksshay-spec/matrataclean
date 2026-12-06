// frontend/src/pages/center/DocumentPolicyCharge.tsx
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2, CheckCircle2, ArrowLeft, RefreshCw, Copy } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  requestDocumentService,
  type DocumentRequest,
} from "@/services/center/requestDocumentService";

// ─── Nominee details form — required by SafeTree, not stored on Donor ─────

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

function NomineeForm({
  onSubmit,
  submitting,
}: {
  onSubmit: (values: NomineeFormState) => void;
  submitting: boolean;
}) {
  const [values, setValues] = useState<NomineeFormState>(EMPTY_NOMINEE);

  const canSubmit =
    values.nomineeName.trim() &&
    values.nomineeRelation.trim() &&
    /^\d{4}-\d{2}-\d{2}$/.test(values.nomineeDob) &&
    values.nomineeGender &&
    /^\d{6}$/.test(values.pinCode);

  return (
    <div className="space-y-3 rounded-md border p-4">
      <p className="text-sm font-medium">
        A few more details are needed to issue the policy
      </p>
      <p className="text-xs text-muted-foreground">
        The insurer requires nominee information and a PIN code that we don't
        already have on file for this donor.
      </p>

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
        onClick={() => onSubmit(values)}
      >
        {submitting ? "Creating policy proposal..." : "Generate Policy & Payment Links"}
      </Button>
    </div>
  );
}

// ─── Payment link + issuance status panel ─────────────────────────────────

function PolicyLinkRow({
  label,
  link,
  status,
  policyNo,
  pdfUrl,
}: {
  label: string;
  link?: string | null;
  status?: string | null;
  policyNo?: string | null;
  pdfUrl?: string | null;
}) {
  const issued = status === "Issued";

  const copyLink = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    toast.success(`${label} payment link copied.`);
  };

  return (
    <div className="rounded-md border p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium">{label}</p>
        {issued ? (
          <span className="flex items-center gap-1 text-xs text-emerald-600">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Issued{policyNo ? ` — ${policyNo}` : ""}
          </span>
        ) : (
          <span className="text-xs text-muted-foreground">
            {status ?? "Payment Pending"}
          </span>
        )}
      </div>

      {issued && pdfUrl ? (
        <a
          href={pdfUrl}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-block text-xs text-primary underline"
        >
          Download policy PDF
        </a>
      ) : (
        link && (
          <div className="mt-2 flex items-center gap-2">
            <Input readOnly value={link} className="text-xs" />
            <Button variant="outline" size="sm" onClick={copyLink}>
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
        )
      )}
    </div>
  );
}

export default function DocumentPolicyCharge() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState<DocumentRequest | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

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

        if (!existing.platformChargePaid) {
          navigate(`/center/donor-requests/document/${id}/platform-charge`, {
            replace: true,
          });
          return;
        }

        if (existing.status === "COMPLETED") {
          navigate(`/center/donor-requests/document/${id}/success`, {
            replace: true,
          });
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
  }, [id, navigate]);

  // Poll SafeTree status every 20s once a proposal exists and isn't done yet.
  useEffect(() => {
    if (!id || !request) return;
    if (!request.safetreeInsuredPersonId) return;
    if (request.status === "COMPLETED") return;

    pollRef.current = setInterval(async () => {
      try {
        const updated = await requestDocumentService.refreshPolicyStatus(id);
        setRequest(updated);
        if (updated.status === "COMPLETED") {
          if (pollRef.current) clearInterval(pollRef.current);
          toast.success("Both policies issued! Redirecting...");
          navigate(`/center/donor-requests/document/${id}/success`, {
            replace: true,
          });
        }
      } catch {
        // Silent — next tick will retry.
      }
    }, 20000);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [id, request, navigate]);

  const handleIssuePolicy = async (nominee: {
    nomineeName: string;
    nomineeRelation: string;
    nomineeDob: string;
    nomineeGender: "Male" | "Female" | "Other" | "";
    pinCode: string;
  }) => {
    if (!id || !nominee.nomineeGender) return;
    setIssuing(true);
    try {
      const updated = await requestDocumentService.issuePolicy(id, {
        ...nominee,
        nomineeGender: nominee.nomineeGender,
      });
      setRequest(updated);
      toast.success(
        "Policy proposal created. Share the payment links with the donor.",
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        "Failed to create policy proposal";
      toast.error(msg);
    } finally {
      setIssuing(false);
    }
  };

  const handleManualRefresh = async () => {
    if (!id) return;
    setRefreshing(true);
    try {
      const updated = await requestDocumentService.refreshPolicyStatus(id);
      setRequest(updated);
      if (updated.status === "COMPLETED") {
        toast.success("Both policies issued!");
        navigate(`/center/donor-requests/document/${id}/success`, {
          replace: true,
        });
      } else {
        toast.info("Still pending — we'll keep checking automatically.");
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.message || err?.message || "Status check failed";
      toast.error(msg);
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

  const showNomineeForm = !request.safetreeInsuredPersonId;
  const showPolicyLinks = !!request.safetreeInsuredPersonId;

  return (
    <div className="mx-auto max-w-md space-y-4">
      <Button
        variant="ghost"
        size="sm"
        className="gap-1.5 bg-primary text-muted-foreground"
        onClick={() =>
          navigate(`/center/donor-requests/document/${id}/platform-charge`)
        }
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </Button>

      <Card>
        <CardHeader>
          <CardTitle>Step 2 of 2 — Issue Policy</CardTitle>
          <CardDescription>
            {showPolicyLinks
              ? "Share these payment links with the donor. We'll auto-detect once both policies are issued."
              : "Fill in the nominee details below to generate the insurance policy and payment links."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-md border p-4">
            <p className="text-sm text-muted-foreground">Donor</p>
            <p className="font-medium">
              {request.donor?.fullName} ({request.donor?.displayCode})
            </p>
          </div>

          {showNomineeForm && (
            <NomineeForm onSubmit={handleIssuePolicy} submitting={issuing} />
          )}

          {showPolicyLinks && (
            <div className="space-y-3">
              <PolicyLinkRow
                label="Health Insurance"
                link={request.healthPaymentLink}
                status={request.healthPolicyStatus}
                policyNo={request.healthPolicyNo}
                pdfUrl={request.healthPolicyPdfUrl}
              />
              <PolicyLinkRow
                label="Life Insurance"
                link={request.lifePaymentLink}
                status={request.lifePolicyStatus}
                policyNo={request.lifePolicyNo}
                pdfUrl={request.lifePolicyPdfUrl}
              />

              <Button
                variant="outline"
                className="w-full gap-1.5"
                onClick={handleManualRefresh}
                disabled={refreshing}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                {refreshing ? "Checking..." : "Check Status Now"}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                We also check automatically every 20 seconds.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}