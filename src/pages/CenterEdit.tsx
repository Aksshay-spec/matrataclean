// frontend/src/pages/CenterEdit.tsx
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Save,
  Eye,
  EyeOff,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { STATES, STATES_CITIES } from "@/lib/locations";
import { centerService } from "@/services/centerService";
import { toast } from "sonner";

// ── Step titles ───────────────────────────────────────────────────────────────
const STEP_TITLES = ["Center Details", "Business Rules"];

// ── Step 1 form type ──────────────────────────────────────────────────────────
type Step1Form = {
  centerName: string;
  password: string; // optional on edit — blank means "don't change"
  doctorName: string;
  counsellorName: string;
  contactPerson: string;
  mobileNumber: string;
  email: string;
  state: string;
  city: string;
  address: string;
};

// ── Step 2 form type ──────────────────────────────────────────────────────────
type Step2Form = {
  creditLimit: string;
  tcs: string;
  costPerDonor: string;
  costPerDonorDocument: string;
  // NEW — whether the Agreed Price above already includes the policy charge.
  agreedPriceIncludesPolicy: boolean;
};

const emptyStep1: Step1Form = {
  centerName: "",
  password: "",
  doctorName: "",
  counsellorName: "",
  contactPerson: "",
  mobileNumber: "",
  email: "",
  state: "",
  city: "",
  address: "",
};

const emptyStep2: Step2Form = {
  creditLimit: "",
  tcs: "",
  costPerDonor: "",
  costPerDonorDocument: "",
  agreedPriceIncludesPolicy: false, // NEW
};

// ── Step indicator ────────────────────────────────────────────────────────────
function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-2 mb-6">
      {STEP_TITLES.map((title, i) => {
        const step = i + 1;
        const active = step === current;
        const done = step < current;
        return (
          <div key={step} className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <div
                className={[
                  "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold border",
                  active
                    ? "bg-primary text-primary-foreground border-primary"
                    : done
                      ? "bg-primary/20 text-primary border-primary/30"
                      : "bg-muted text-muted-foreground border-border",
                ].join(" ")}
              >
                {step}
              </div>
              <span
                className={[
                  "text-sm hidden sm:inline",
                  active
                    ? "font-semibold text-foreground"
                    : "text-muted-foreground",
                ].join(" ")}
              >
                {title}
              </span>
            </div>
            {i < STEP_TITLES.length - 1 && (
              <div className="h-px w-6 bg-border" />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Field wrapper ─────────────────────────────────────────────────────────────
function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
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

// ── Main component ────────────────────────────────────────────────────────────
export default function CenterEdit() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();

  const [step, setStep] = useState(1);
  const [step1, setStep1] = useState<Step1Form>(emptyStep1);
  const [step2, setStep2] = useState<Step2Form>(emptyStep2);

  const [errors1, setErrors1] = useState<
    Partial<Record<keyof Step1Form, string>>
  >({});

  const [errors2, setErrors2] = useState<
    Partial<Record<keyof Step2Form, string>>
  >({});

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const cities = useMemo(
    () => (step1.state ? (STATES_CITIES[step1.state] ?? []) : []),
    [step1.state],
  );

  // ── Load existing center and pre-fill the form ─────────────────────────────
  useEffect(() => {
    if (!id) {
      toast.error("No center specified");
      navigate("/centers");
      return;
    }

    let cancelled = false;

    const loadCenter = async () => {
      setLoading(true);
      try {
        const center = await centerService.findById(id);
        if (!center) {
          toast.error("Center not found");
          navigate("/centers");
          return;
        }
        if (cancelled) return;

        setStep1({
          centerName: center.centerName ?? "",
          password: "",
          doctorName: center.doctorName ?? "",
          counsellorName: center.counsellorName ?? "",
          contactPerson: center.contactPerson ?? "",
          mobileNumber: center.mobileNumber ?? "",
          email: center.email ?? "",
          state: center.state ?? "",
          city: center.city ?? "",
          address: center.address ?? "",
        });

        setStep2({
          creditLimit:
            center.businessRule?.creditLimit != null
              ? String(center.businessRule.creditLimit)
              : "",
          tcs:
            center.businessRule?.tcs != null
              ? String(center.businessRule.tcs)
              : "",
          costPerDonor:
            center.businessRule?.costPerDonor != null
              ? String(center.businessRule.costPerDonor)
              : "",
          costPerDonorDocument:
            center.businessRule?.costPerDonorDocument != null
              ? String(center.businessRule.costPerDonorDocument)
              : "",
          // NEW — pre-fill the checkbox from the loaded center
          agreedPriceIncludesPolicy:
            center.businessRule?.agreedPriceIncludesPolicy ?? false,
        });
      } catch (err) {
        toast.error((err as Error).message || "Failed to load center");
        navigate("/centers");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadCenter();

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  // ── Setters ──────────────────────────────────────────────────────────────────
  const set1 = <K extends keyof Step1Form>(key: K, value: Step1Form[K]) => {
    setStep1((f) => ({ ...f, [key]: value }));
    setErrors1((e) => ({ ...e, [key]: undefined }));
  };

  const set2 = <K extends keyof Step2Form>(key: K, value: Step2Form[K]) => {
    setStep2((f) => ({ ...f, [key]: value }));
    setErrors2((e) => ({ ...e, [key]: undefined }));
  };

  // ── Validate step 1 ───────────────────────────────────────────────────────────
  const validateStep1 = (): boolean => {
    const e: Partial<Record<keyof Step1Form, string>> = {};

    if (!step1.centerName.trim()) {
      e.centerName = "Center name is required";
    }
    // Password is optional on edit — only validate if the user typed one
    if (step1.password && step1.password.length < 6) {
      e.password = "Password must be at least 6 characters";
    }
    if (step1.mobileNumber && !/^\d{10}$/.test(step1.mobileNumber)) {
      e.mobileNumber = "Enter a valid 10-digit mobile number";
    }
    if (step1.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(step1.email)) {
      e.email = "Enter a valid email address";
    }

    setErrors1(e);
    return Object.keys(e).length === 0;
  };

  // ── Validate step 2 ───────────────────────────────────────────────────────────
  const validateStep2 = (): boolean => {
    const e: Partial<Record<keyof Step2Form, string>> = {};

    if (step2.creditLimit && isNaN(Number(step2.creditLimit))) {
      e.creditLimit = "Must be a valid number";
    }
    if (step2.tcs && isNaN(Number(step2.tcs))) {
      e.tcs = "Must be a valid number";
    }
    if (step2.tcs && Number(step2.tcs) < 0) {
      e.tcs = "TCS % cannot be negative";
    }
    if (step2.tcs && Number(step2.tcs) > 100) {
      e.tcs = "TCS % cannot exceed 100";
    }
    if (step2.costPerDonor && isNaN(Number(step2.costPerDonor))) {
      e.costPerDonor = "Must be a valid number";
    }
    if (
      step2.costPerDonorDocument &&
      isNaN(Number(step2.costPerDonorDocument))
    ) {
      e.costPerDonorDocument = "Must be a valid number";
    }

    setErrors2(e);
    return Object.keys(e).length === 0;
  };

  // ── Next ─────────────────────────────────────────────────────────────────────
  const handleNext = () => {
    if (step === 1) {
      if (!validateStep1()) return;
    }
    setStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ── Back ─────────────────────────────────────────────────────────────────────
  const handleBack = () => {
    setStep((s) => s - 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ── Submit ───────────────────────────────────────────────────────────────────
  const onSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validateStep2()) return;
    if (!id) return;

    setSaving(true);
    try {
      await centerService.update(id, {
        centerName: step1.centerName,
        ...(step1.password ? { password: step1.password } : {}),
        doctorName: step1.doctorName || undefined,
        counsellorName: step1.counsellorName || undefined,
        contactPerson: step1.contactPerson || undefined,
        mobileNumber: step1.mobileNumber || undefined,
        email: step1.email || undefined,
        state: step1.state || undefined,
        city: step1.city || undefined,
        address: step1.address || undefined,
        businessRule: {
          creditLimit: step2.creditLimit
            ? Number(step2.creditLimit)
            : undefined,
          tcs: step2.tcs ? Number(step2.tcs) : undefined,
          costPerDonor: step2.costPerDonor
            ? Number(step2.costPerDonor)
            : undefined,
          costPerDonorDocument: step2.costPerDonorDocument
            ? Number(step2.costPerDonorDocument)
            : undefined,
          // NEW — only meaningful when an Agreed Price is actually set
          agreedPriceIncludesPolicy: step2.costPerDonor
            ? step2.agreedPriceIncludesPolicy
            : undefined,
        },
      });
      toast.success("Center updated successfully");
      navigate("/centers");
    } catch (err) {
      toast.error((err as Error).message || "Failed to update center");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl">
        <Card>
          <CardContent className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading center details…
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/centers">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to Centers
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Edit Center</CardTitle>
          <StepIndicator current={step} />
        </CardHeader>

        <CardContent>
          {/* ── STEP 1: Center Details ──────────────────────────────────── */}
          {step === 1 && (
            <div className="grid gap-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b pb-1 mb-4">
                  Center Details
                </h3>
              </div>

              <Field label="Center Name" error={errors1.centerName} required>
                <Input
                  placeholder="Full name of the center"
                  value={step1.centerName}
                  onChange={(e) => set1("centerName", e.target.value)}
                />
              </Field>
              <Field label="Password" error={errors1.password}>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="Leave blank to keep current password"
                    value={step1.password}
                    onChange={(e) => set1("password", e.target.value)}
                    className="pr-10"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </Field>

              <Field label="Doctor Name">
                <Input
                  placeholder="Primary doctor's name"
                  value={step1.doctorName}
                  onChange={(e) => set1("doctorName", e.target.value)}
                />
              </Field>

              <Field label="Counsellor Name">
                <Input
                  placeholder="Counsellor's name"
                  value={step1.counsellorName}
                  onChange={(e) => set1("counsellorName", e.target.value)}
                />
              </Field>

              <Field label="Contact Person">
                <Input
                  placeholder="Primary point of contact"
                  value={step1.contactPerson}
                  onChange={(e) => set1("contactPerson", e.target.value)}
                />
              </Field>

              <div className="sm:col-span-2">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b pb-1 mb-4 mt-2">
                  Contact Information
                </h3>
              </div>

              <Field label="Mobile Number" error={errors1.mobileNumber}>
                <Input
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  value={step1.mobileNumber}
                  onChange={(e) =>
                    set1(
                      "mobileNumber",
                      e.target.value.replace(/\D/g, "").slice(0, 10),
                    )
                  }
                />
              </Field>

              <Field label="Email" error={errors1.email}>
                <Input
                  type="email"
                  placeholder="email@example.com"
                  value={step1.email}
                  onChange={(e) => set1("email", e.target.value)}
                />
              </Field>

              <div className="sm:col-span-2">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b pb-1 mb-4 mt-2">
                  Address
                </h3>
              </div>

              <Field label="State">
                <Select
                  value={step1.state}
                  onValueChange={(v) => {
                    set1("state", v);
                    set1("city", "");
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    {STATES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <Field label="City">
                <Select
                  value={step1.city}
                  onValueChange={(v) => set1("city", v)}
                  disabled={!step1.state}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={
                        step1.state ? "Select city" : "Select state first"
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {cities.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>

              <div className="sm:col-span-2">
                <Field label="Full Address">
                  <Textarea
                    rows={3}
                    placeholder="Building / floor, street, area, pincode"
                    value={step1.address}
                    onChange={(e) => set1("address", e.target.value)}
                  />
                </Field>
              </div>

              <div className="flex justify-end sm:col-span-2">
                <Button
                  className="bg-primary text-black hover:text-white"
                  type="button"
                  onClick={handleNext}
                >
                  Next <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {/* ── STEP 2: Business Rules ──────────────────────────────────── */}
          {step === 2 && (
            <form
              onSubmit={onSubmit}
              className="grid gap-5 sm:grid-cols-2"
              noValidate
            >
              <div className="sm:col-span-2">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b pb-1 mb-1">
                  Business Rules
                </h3>
                <p className="text-sm text-muted-foreground mt-2 mb-2">
                  All fields in this section are optional.
                </p>
              </div>

              <Field label="Number of Donors" error={errors2.creditLimit}>
                <Input
                  inputMode="decimal"
                  placeholder="e.g. 500000"
                  value={step2.creditLimit}
                  onChange={(e) =>
                    set2("creditLimit", e.target.value.replace(/[^0-9.]/g, ""))
                  }
                />
              </Field>

              <Field label="TCS %" error={errors2.tcs}>
                <Input
                  inputMode="decimal"
                  placeholder="e.g. 0.1"
                  value={step2.tcs}
                  onChange={(e) =>
                    set2("tcs", e.target.value.replace(/[^0-9.]/g, ""))
                  }
                />
              </Field>

              {/* Agreed Price + the "includes policy charge?" checkbox */}
              <div className="space-y-2">
                <Field label="Agreed Price (₹)" error={errors2.costPerDonor}>
                  <Input
                    inputMode="decimal"
                    placeholder="e.g. 500"
                    value={step2.costPerDonor}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                      set2("costPerDonor", cleaned);
                      // Reset the checkbox if the price is cleared out, so a
                      // stale "yes" doesn't linger with no price set.
                      if (!cleaned) {
                        set2("agreedPriceIncludesPolicy", false);
                      }
                    }}
                  />
                </Field>

                {/* NEW — only shown once an Agreed Price has been entered */}
                {!!step2.costPerDonor && (
                  <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                    <Checkbox
                      checked={step2.agreedPriceIncludesPolicy}
                      onCheckedChange={(checked) =>
                        set2("agreedPriceIncludesPolicy", checked === true)
                      }
                    />
                    Does this agreed price include the policy charge amount?
                  </label>
                )}
              </div>

              <Field
                label="Cost Per Donor Document (₹)"
                error={errors2.costPerDonorDocument}
              >
                <Input
                  inputMode="decimal"
                  placeholder="e.g. 100"
                  value={step2.costPerDonorDocument}
                  onChange={(e) =>
                    set2(
                      "costPerDonorDocument",
                      e.target.value.replace(/[^0-9.]/g, ""),
                    )
                  }
                />
              </Field>

              <div className="flex flex-wrap justify-between gap-2 sm:col-span-2">
                <Button
                  className="bg-primary text-black hover:text-white hover:bg-black"
                  type="button"
                  variant="outline"
                  onClick={handleBack}
                  disabled={saving}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" /> Back
                </Button>
                <Button
                  className="bg-primary text-black hover:text-white"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving…
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" /> Update Center
                    </>
                  )}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
