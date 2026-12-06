// frontend/src/pages/subAgent/SubAgentCreateDonor.tsx
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Loader2, Save, XCircle } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

import { subAgentDonorService } from "@/services/subAgent/subAgentDonorService";
// Reusing the same existence-check endpoint/service used on the
// Donors.tsx "Add Donor" flow — it's role-agnostic on the backend
// (`/donors/check-aadhaar/:aadhaar`, safe for any authenticated role).
import { donorService } from "@/services/donorService";

const AADHAAR_LEN = 12;

type AadhaarCheckStatus =
  | "idle"
  | "checking"
  | "available"
  | "exists"
  | "error";

function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string | null;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}

function AadhaarStatusBadge({ status }: { status: AadhaarCheckStatus }) {
  if (status === "checking") {
    return (
      <Badge
        variant="outline"
        className="gap-1.5 text-xs text-muted-foreground"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        Checking Aadhaar…
      </Badge>
    );
  }

  if (status === "available") {
    return (
      <Badge
        variant="outline"
        className="gap-1.5 border-emerald-500/40 text-xs text-emerald-600 dark:text-emerald-400"
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        Aadhaar not exist in database — you can add this donor
      </Badge>
    );
  }

  if (status === "exists") {
    return (
      <Badge
        variant="outline"
        className="gap-1.5 border-destructive/40 text-xs text-destructive"
      >
        <XCircle className="h-3.5 w-3.5" />
        This Aadhaar already exists in the database
      </Badge>
    );
  }

  if (status === "error") {
    return (
      <Badge
        variant="outline"
        className="gap-1.5 border-destructive/40 text-xs text-destructive"
      >
        <XCircle className="h-3.5 w-3.5" />
        Couldn't verify Aadhaar. Please try again.
      </Badge>
    );
  }

  return null;
}

export default function SubAgentCreateDonor() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Passed in from SubAgentDonorRequests.tsx when the sub-agent clicks
  // "Add <BloodGroup> Donor" against a specific request.
  const bloodGroup = searchParams.get("bloodGroup") ?? "";
  const requestId = searchParams.get("requestId") ?? "";

  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [aadhaarError, setAadhaarError] = useState<string | null>(null);

  // NEW — tracks the live existence-check state for the entered Aadhaar.
  const [aadhaarStatus, setAadhaarStatus] =
    useState<AadhaarCheckStatus>("idle");

  const [fullName, setFullName] = useState("");
  const [fullNameError, setFullNameError] = useState<string | null>(null);

  const [mobileNumber, setMobileNumber] = useState("");
  const [mobileError, setMobileError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);

  // NEW — rest of the form only unlocks once we've confirmed the
  // Aadhaar does NOT already exist.
  const fieldsEnabled = aadhaarStatus === "available";

  // NEW — auto-check Aadhaar existence once 12 digits are entered.
  // Debounced slightly so we don't fire a request on every keystroke,
  // and cancels/ignores stale results if the user keeps typing/edits.
  useEffect(() => {
    if (aadhaarNumber.length !== AADHAAR_LEN) {
      setAadhaarStatus("idle");
      return;
    }

    let cancelled = false;
    setAadhaarStatus("checking");

    const timer = setTimeout(async () => {
      try {
        const exists = await donorService.checkAadhaarExists(aadhaarNumber);
        if (cancelled) return;
        setAadhaarStatus(exists ? "exists" : "available");
      } catch {
        if (cancelled) return;
        setAadhaarStatus("error");
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [aadhaarNumber]);

  const handleAadhaarChange = (value: string) => {
    const next = value.replace(/\D/g, "").slice(0, AADHAAR_LEN);
    setAadhaarNumber(next);
    setAadhaarError(null);

    // Reset downstream state whenever the Aadhaar changes so stale
    // "available"/"exists" status (and previously entered details)
    // never carry over to a different Aadhaar number.
    setAadhaarStatus("idle");
    setFullName("");
    setFullNameError(null);
    setMobileNumber("");
    setMobileError(null);
  };

  const validate = (): boolean => {
    let valid = true;

    if (!/^\d{12}$/.test(aadhaarNumber)) {
      setAadhaarError("Aadhaar must be a valid 12-digit number");
      valid = false;
    } else {
      setAadhaarError(null);
    }

    if (aadhaarStatus === "exists") {
      toast.error("This Aadhaar already exists in the database.");
      valid = false;
    } else if (aadhaarStatus === "checking") {
      toast.error("Please wait for the Aadhaar check to finish.");
      valid = false;
    } else if (aadhaarStatus !== "available") {
      toast.error("Please enter and verify the Aadhaar number first.");
      valid = false;
    }

    if (!fullName.trim()) {
      setFullNameError("Full name is required");
      valid = false;
    } else if (!/^[A-Za-z\s.'-]+$/.test(fullName)) {
      setFullNameError("Name can contain letters only");
      valid = false;
    } else {
      setFullNameError(null);
    }

    if (!/^\d{10}$/.test(mobileNumber)) {
      setMobileError("Enter a valid 10-digit mobile number");
      valid = false;
    } else {
      setMobileError(null);
    }

    if (!requestId) {
      toast.error("Missing request context. Please go back and try again.");
      valid = false;
    }

    return valid;
  };

  const handleSave = async () => {
    if (!validate()) return;

    setSaving(true);
    try {
      await subAgentDonorService.create({
        aadhaar: aadhaarNumber,
        name: fullName,
        mobileNumber,
        requestId,
      });

      toast.success("Donor added successfully");
      navigate("/sub-agent/donor-requests");
    } catch (err) {
      toast.error((err as Error).message || "Failed to save donor");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/sub-agent/donor-requests">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to Requests
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            Add New Donor
            {bloodGroup ? (
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                for {bloodGroup} request
              </span>
            ) : null}
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-5">
          <Field label="Aadhaar Number" error={aadhaarError} required>
            <Input
              inputMode="numeric"
              maxLength={AADHAAR_LEN}
              placeholder="12 digit Aadhaar"
              value={aadhaarNumber}
              onChange={(e) => handleAadhaarChange(e.target.value)}
              disabled={saving}
            />
            <div className="mt-1.5">
              <AadhaarStatusBadge status={aadhaarStatus} />
            </div>
          </Field>

          <Field label="Full Name" error={fullNameError} required>
            <Input
              placeholder="As per Aadhaar"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setFullNameError(null);
              }}
              disabled={saving || !fieldsEnabled}
            />
          </Field>

          <Field label="Mobile Number" error={mobileError} required>
            <Input
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={mobileNumber}
              onChange={(e) => {
                setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 10));
                setMobileError(null);
              }}
              disabled={saving || !fieldsEnabled}
            />
          </Field>

          <Field label="Blood Group">
            <Input value={bloodGroup || "—"} disabled readOnly />
          </Field>

          <div className="flex justify-end">
            <Button
              className="bg-primary text-black hover:text-white"
              type="button"
              onClick={handleSave}
              disabled={saving || !fieldsEnabled}
            >
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" /> Save Donor
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
