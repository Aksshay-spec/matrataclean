// frontend/src/pages/CenterCreate.tsx
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Controller, useForm, type SubmitHandler } from "react-hook-form";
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
import { INDIA_STATES, INDIA_STATES_CITIES } from "@/data/indiaStatesCities";
import { centerService } from "@/services/centerService";
import { toast } from "sonner";

// ── Step titles ───────────────────────────────────────────────────────────────
const STEP_TITLES = ["Center Details", "Business Rules"];

// ── Shared validation rules ──────────────────────────────────────────────
// Name fields (person names) — letters and spaces only, no digits/symbols.
const NAME_REGEX = /^[A-Za-z\s]+$/;
const NAME_ERROR = "Name can only contain letters and spaces";

// Indian mobile numbers: 10 digits, first digit 6-9.
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;
const MOBILE_ERROR = "Enter a valid 10-digit Indian mobile number";

// Password rule: >= 6 chars, 1 upper, 1 lower, 1 number, 1 special char.
const PASSWORD_RULE_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/;
const PASSWORD_RULE_MESSAGE =
  "Min 6 characters, with 1 uppercase, 1 lowercase, 1 number & 1 special character";

// ── Form field types (both steps share one react-hook-form instance) ────────
type FormValues = {
  // Step 1 — Center Details
  centerName: string;
  password: string;
  doctorName: string;
  counsellorName: string;
  contactPerson: string;
  mobileNumber: string;
  email: string;
  state: string;
  city: string;
  address: string;

  // Step 2 — Business Rules
  creditLimit: string;
  tcs: string;
  costPerDonor: string;
  costPerDonorDocument: string;
  // NEW — whether the Agreed Price above already includes the policy charge.
  agreedPriceIncludesPolicy: boolean;
};

const defaultValues: FormValues = {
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

  creditLimit: "",
  tcs: "",
  costPerDonor: "",
  costPerDonorDocument: "",
  agreedPriceIncludesPolicy: false, // NEW
};

// Fields validated before moving from Step 1 to Step 2.
const STEP1_VALIDATED_FIELDS: (keyof FormValues)[] = [
  "centerName",
  "password",
  "doctorName",
  "counsellorName",
  "contactPerson",
  "mobileNumber",
  "email",
];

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
export default function CenterCreate() {
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // ── react-hook-form ─────────────────────────────────────────────────────
  // mode: "onBlur" makes errors appear the moment a field loses focus,
  // instead of only when the Next / Save button is clicked.
  const {
    register,
    control,
    handleSubmit,
    trigger,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    mode: "onBlur",
    reValidateMode: "onBlur",
    defaultValues,
  });

  const selectedState = watch("state");
  // NEW — watch Agreed Price so we know when to reveal the checkbox.
  const costPerDonorValue = watch("costPerDonor");

  const cities = useMemo(
    () => (selectedState ? (INDIA_STATES_CITIES[selectedState] ?? []) : []),
    [selectedState],
  );

  // ── Next ─────────────────────────────────────────────────────────────────────
  const handleNext = async () => {
    const valid = await trigger(STEP1_VALIDATED_FIELDS);
    if (!valid) return;
    setStep((s) => s + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ── Back ─────────────────────────────────────────────────────────────────────
  const handleBack = () => {
    setStep((s) => s - 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ── Submit ───────────────────────────────────────────────────────────────────
  const onSubmit: SubmitHandler<FormValues> = async (data) => {
    setSaving(true);
    try {
      await centerService.create({
        centerName: data.centerName,
        password: data.password,
        doctorName: data.doctorName || undefined,
        counsellorName: data.counsellorName || undefined,
        contactPerson: data.contactPerson || undefined,
        mobileNumber: data.mobileNumber || undefined,
        email: data.email || undefined,
        state: data.state || undefined,
        city: data.city || undefined,
        address: data.address || undefined,
        businessRule: {
          creditLimit: data.creditLimit ? Number(data.creditLimit) : undefined,

          tcs: data.tcs ? Number(data.tcs) : undefined,

          costPerDonor: data.costPerDonor
            ? Number(data.costPerDonor)
            : undefined,

          costPerDonorDocument: data.costPerDonorDocument
            ? Number(data.costPerDonorDocument)
            : undefined,

          // NEW — only meaningful when an Agreed Price was actually entered.
          agreedPriceIncludesPolicy: data.costPerDonor
            ? data.agreedPriceIncludesPolicy
            : undefined,
        },
      });
      toast.success("Center added successfully");
      navigate("/centers");
    } catch (err) {
      toast.error((err as Error).message || "Failed to save center");
    } finally {
      setSaving(false);
    }
  };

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
          <CardTitle>Add New Center</CardTitle>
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

              <Field
                label="Center Name"
                error={errors.centerName?.message}
                required
              >
                <Input
                  placeholder="Full name of the center"
                  {...register("centerName", {
                    validate: (v) => {
                      if (!v.trim()) return "Center name is required";

                      // Allow letters, spaces, and special characters.
                      // Numbers are not allowed.
                      if (/\d/.test(v)) {
                        return "Center name cannot contain numbers";
                      }

                      return true;
                    },
                  })}
                />
              </Field>

              <Field label="Password" error={errors.password?.message} required>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter center password"
                    className="pr-10"
                    {...register("password", {
                      validate: (v) => {
                        if (!v.trim()) return "Password is required";
                        if (!PASSWORD_RULE_REGEX.test(v))
                          return PASSWORD_RULE_MESSAGE;
                        return true;
                      },
                    })}
                  />

                  <button
                    type="button"
                    tabIndex={-1}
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
                <p className="text-xs text-muted-foreground">
                  {PASSWORD_RULE_MESSAGE}.
                </p>
              </Field>

              <Field label="Doctor Name" error={errors.doctorName?.message}>
                <Input
                  placeholder="Primary doctor's name"
                  {...register("doctorName", {
                    validate: (v) => !v || NAME_REGEX.test(v) || NAME_ERROR,
                  })}
                />
              </Field>

              <Field
                label="Counsellor Name"
                error={errors.counsellorName?.message}
              >
                <Input
                  placeholder="Counsellor's name"
                  {...register("counsellorName", {
                    validate: (v) => !v || NAME_REGEX.test(v) || NAME_ERROR,
                  })}
                />
              </Field>

              <Field
                label="Contact Person"
                error={errors.contactPerson?.message}
              >
                <Input
                  placeholder="Primary point of contact"
                  {...register("contactPerson", {
                    validate: (v) => !v || NAME_REGEX.test(v) || NAME_ERROR,
                  })}
                />
              </Field>

              <div className="sm:col-span-2">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b pb-1 mb-4 mt-2">
                  Contact Information
                </h3>
              </div>

              <Field label="Mobile Number" error={errors.mobileNumber?.message}>
                <Input
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit mobile number"
                  {...register("mobileNumber", {
                    validate: (v) =>
                      !v || INDIAN_MOBILE_REGEX.test(v) || MOBILE_ERROR,
                  })}
                  onChange={(e) => {
                    setValue(
                      "mobileNumber",
                      e.target.value.replace(/\D/g, "").slice(0, 10),
                      { shouldDirty: true },
                    );
                  }}
                />
              </Field>

              <Field label="Email" error={errors.email?.message}>
                <Input
                  type="email"
                  placeholder="email@example.com"
                  {...register("email", {
                    validate: (v) =>
                      !v ||
                      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ||
                      "Enter a valid email address",
                  })}
                />
              </Field>

              <div className="sm:col-span-2">
                <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground border-b pb-1 mb-4 mt-2">
                  Address
                </h3>
              </div>

              <Field label="State">
                <Controller
                  control={control}
                  name="state"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => {
                        field.onChange(v);
                        setValue("city", "");
                      }}
                    >
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue placeholder="Select state" />
                      </SelectTrigger>
                      <SelectContent>
                        {INDIA_STATES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field label="City">
                <Controller
                  control={control}
                  name="city"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={!selectedState}
                    >
                      <SelectTrigger onBlur={field.onBlur}>
                        <SelectValue
                          placeholder={
                            selectedState ? "Select city" : "Select state first"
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
                  )}
                />
              </Field>

              <div className="sm:col-span-2">
                <Field label="Full Address">
                  <Textarea
                    rows={3}
                    placeholder="Building / floor, street, area, pincode"
                    {...register("address")}
                  />
                </Field>
              </div>

              <div className="flex justify-end sm:col-span-2">
                <Button
                  className="bg-primary text-black hover:text-white"
                  type="button"
                  onClick={handleNext}
                  disabled={saving}
                >
                  {saving ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      Next <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}

          {/* ── STEP 2: Business Rules ──────────────────────────────────── */}
          {step === 2 && (
            <form
              onSubmit={handleSubmit(onSubmit)}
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

              <Field
                label="Credit (Number of Donor)"
                error={errors.creditLimit?.message}
              >
                <Input
                  inputMode="decimal"
                  placeholder="Credit limit for number of donors"
                  {...register("creditLimit", {
                    validate: (v) =>
                      !v || !isNaN(Number(v)) || "Must be a valid number",
                  })}
                  onChange={(e) =>
                    setValue(
                      "creditLimit",
                      e.target.value.replace(/[^0-9.]/g, ""),
                    )
                  }
                />
              </Field>

              <Field label="TCS %" error={errors.tcs?.message}>
                <Input
                  inputMode="decimal"
                  placeholder="e.g. 1"
                  {...register("tcs", {
                    validate: (v) => {
                      if (!v) return true;
                      if (isNaN(Number(v))) return "Must be a valid number";
                      if (Number(v) < 0) return "TCS % cannot be negative";
                      if (Number(v) > 100) return "TCS % cannot exceed 100";
                      return true;
                    },
                  })}
                  onChange={(e) =>
                    setValue("tcs", e.target.value.replace(/[^0-9.]/g, ""))
                  }
                />
              </Field>

              {/* Agreed Price + the new "includes policy charge?" checkbox */}
              <div className="space-y-2">
                <Field
                  label="Agreed Price (₹)"
                  error={errors.costPerDonor?.message}
                >
                  <Input
                    inputMode="decimal"
                    placeholder="e.g. 500"
                    {...register("costPerDonor", {
                      validate: (v) =>
                        !v || !isNaN(Number(v)) || "Must be a valid number",
                    })}
                    onChange={(e) => {
                      const cleaned = e.target.value.replace(/[^0-9.]/g, "");
                      setValue("costPerDonor", cleaned);
                      // If the price is cleared out, reset the checkbox too
                      // so a stale "yes" doesn't linger with no price set.
                      if (!cleaned) {
                        setValue("agreedPriceIncludesPolicy", false);
                      }
                    }}
                  />
                </Field>

                {/* NEW — only shown once an Agreed Price has been entered */}
                {!!costPerDonorValue && (
                  <Controller
                    control={control}
                    name="agreedPriceIncludesPolicy"
                    render={({ field }) => (
                      <label className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={(checked) =>
                            field.onChange(checked === true)
                          }
                        />
                        Does this agreed price include the policy charge amount?
                      </label>
                    )}
                  />
                )}
              </div>

              <Field
                label="Cost Per Donor (₹)"
                error={errors.costPerDonorDocument?.message}
              >
                <Input
                  inputMode="decimal"
                  placeholder="e.g. 100"
                  {...register("costPerDonorDocument", {
                    validate: (v) =>
                      !v || !isNaN(Number(v)) || "Must be a valid number",
                  })}
                  onChange={(e) =>
                    setValue(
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
                      <Save className="mr-2 h-4 w-4" /> Save Center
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
