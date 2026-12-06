// frontend/src/pages/InHouseCreateMember.tsx
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm, Controller, type SubmitHandler } from "react-hook-form";
import { ArrowLeft, Eye, EyeOff, Loader2, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  inHouseMemberService,
  type InHouseMemberRole,
} from "@/services/InHouseCreateMemberService";
import { toast } from "sonner";
import { INDIA_STATES, getCitiesForState } from "@/data/indiaStatesCities";

// ── Form field types ─────────────────────────────────────────────────────
type FormValues = {
  role: InHouseMemberRole | "";
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  state: string;
  city: string;
  password: string;
  confirmPassword: string;
  commissionPerDonor: string;
};

const defaultValues: FormValues = {
  role: "",
  name: "",
  email: "",
  phoneNumber: "",
  address: "",
  state: "",
  city: "",
  password: "",
  confirmPassword: "",
  commissionPerDonor: "",
};

// Exact values from the backend's UserRole enum.
const ROLE_OPTIONS: { value: InHouseMemberRole; label: string }[] = [
  { value: "AGENT", label: "Agent" },
  { value: "SUB_AGENT", label: "Sub-Agent" },
];

// Password rule: >= 6 chars, 1 upper, 1 lower, 1 number, 1 special char.
const PASSWORD_RULE_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/;
const PASSWORD_RULE_MESSAGE =
  "Min 6 characters, with 1 uppercase, 1 lowercase, 1 number & 1 special character";

// ── Field wrapper (same pattern as DonorCreate) ──────────────────────────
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

// ── Main component ───────────────────────────────────────────────────────
export default function InHouseCreateMember() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    watch,
    control,
    setValue,
    formState: { errors },
  } = useForm<FormValues>({
    mode: "onBlur",
    defaultValues,
  });

  const selectedState = watch("state");
  const passwordValue = watch("password");
  const cityOptions = getCitiesForState(selectedState);

  const onSubmit: SubmitHandler<FormValues> = async (data) => {
    if (!data.role) {
      setError("role", { type: "manual", message: "Select a role" });
      return;
    }

    if (!data.email.trim() && !data.phoneNumber.trim()) {
      setError("email", {
        type: "manual",
        message: "Provide an email or phone number",
      });
      return;
    }

    setSaving(true);
    try {
      // Pre-flight duplicate check, same idea as the donor Aadhaar check.
      const existing = await inHouseMemberService.checkContactExists({
        email: data.email || undefined,
        phoneNumber: data.phoneNumber || undefined,
      });
      if (existing) {
        setError("email", {
          type: "manual",
          message: "An account with this email or phone already exists",
        });
        setSaving(false);
        return;
      }

      await inHouseMemberService.create({
        role: data.role as InHouseMemberRole,
        name: data.name,
        email: data.email || undefined,
        phoneNumber: data.phoneNumber || undefined,
        address: data.address,
        state: data.state,
        city: data.city,
        password: data.password,
        commissionPerDonor:
          data.commissionPerDonor !== ""
            ? Number(data.commissionPerDonor)
            : undefined,
      });

      const roleLabel = data.role === "AGENT" ? "Agent" : "Sub-Agent";
      toast.success(`${roleLabel} added successfully`);
      navigate("/inhouse-members");
    } catch (err) {
      toast.error((err as Error).message || "Failed to save member");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/inhouse-members">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to In-House Members
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add New In-House Member</CardTitle>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="grid gap-5 sm:grid-cols-2"
            noValidate
          >
            {/* ── Role — decides Agent vs Sub-Agent ─────────────────── */}
            <div className="sm:col-span-2">
              <Field label="Role" error={errors.role?.message} required>
                <Controller
                  name="role"
                  control={control}
                  rules={{ validate: (v) => (!!v ? true : "Role is required") }}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value);
                        clearErrors("role");
                      }}
                      onOpenChange={(open) => {
                        if (!open) field.onBlur();
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        {ROLE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            </div>

            <div className="sm:col-span-2">
              <Field label="Full Name" error={errors.name?.message} required>
                <Input
                  placeholder="Member's full name"
                  {...register("name", {
                    validate: (v) => (v.trim() ? true : "Name is required"),
                  })}
                />
              </Field>
            </div>

            <Field label="Email" error={errors.email?.message}>
              <Input
                type="email"
                placeholder="email@example.com"
                {...register("email", {
                  validate: (v) =>
                    !v ||
                    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ||
                    "Enter a valid email address",
                  onChange: () => clearErrors("email"),
                })}
              />
            </Field>

            <Field label="Mobile Number" error={errors.phoneNumber?.message}>
              <Input
                inputMode="numeric"
                maxLength={10}
                placeholder="10-digit mobile number"
                {...register("phoneNumber", {
                  validate: (v) =>
                    !v ||
                    /^\d{10}$/.test(v) ||
                    "Enter a valid 10-digit mobile number",
                })}
              />
            </Field>

            <p className="text-xs text-muted-foreground sm:col-span-2 -mt-2">
              At least one of email or mobile number is required.
            </p>

            {/* ── Address / State / City ─────────────────────────────── */}
            <div className="sm:col-span-2">
              <Field label="Address" error={errors.address?.message} required>
                <Input
                  placeholder="House / street / area"
                  {...register("address", {
                    validate: (v) =>
                      v.trim().length >= 5
                        ? true
                        : "Address must be at least 5 characters",
                  })}
                />
              </Field>
            </div>

            <Field label="State" error={errors.state?.message} required>
              <Controller
                name="state"
                control={control}
                rules={{ validate: (v) => (!!v ? true : "State is required") }}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                      // City is scoped to state — reset it whenever state
                      // changes so a stale out-of-state city can't linger.
                      setValue("city", "", { shouldValidate: false });
                      clearErrors("state");
                    }}
                    onOpenChange={(open) => {
                      if (!open) field.onBlur();
                    }}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select state" />
                    </SelectTrigger>
                    <SelectContent>
                      {INDIA_STATES.map((state) => (
                        <SelectItem key={state} value={state}>
                          {state}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            <Field label="City" error={errors.city?.message} required>
              <Controller
                name="city"
                control={control}
                rules={{ validate: (v) => (!!v ? true : "City is required") }}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(value) => {
                      field.onChange(value);
                      clearErrors("city");
                    }}
                    onOpenChange={(open) => {
                      if (!open) field.onBlur();
                    }}
                    disabled={!selectedState}
                  >
                    <SelectTrigger>
                      <SelectValue
                        placeholder={
                          selectedState ? "Select city" : "Select state first"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {cityOptions.map((city) => (
                        <SelectItem key={city} value={city}>
                          {city}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </Field>

            {/* ── Password / Confirm Password ────────────────────────── */}
            <Field label="Password" error={errors.password?.message} required>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="At least 6 characters"
                  className="pr-9"
                  {...register("password", {
                    validate: (v) => {
                      if (!v) return "Password is required";
                      if (!PASSWORD_RULE_REGEX.test(v))
                        return PASSWORD_RULE_MESSAGE;
                      return true;
                    },
                  })}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </Field>

            <Field
              label="Confirm Password"
              error={errors.confirmPassword?.message}
              required
            >
              <div className="relative">
                <Input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Re-enter password"
                  className="pr-9"
                  {...register("confirmPassword", {
                    validate: (v) => {
                      if (!v) return "Please confirm the password";
                      if (v !== passwordValue) return "Passwords do not match";
                      return true;
                    },
                  })}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowConfirmPassword((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={
                    showConfirmPassword ? "Hide password" : "Show password"
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </Field>

            <p className="text-xs text-muted-foreground sm:col-span-2 -mt-2">
              {PASSWORD_RULE_MESSAGE}. The member will be required to set a
              new password on first login.
            </p>

            {/* ── Business Rule — optional, no longer compulsory ────── */}
            <div className="sm:col-span-2">
              <Field
                label="Document Charge (₹)"
                error={errors.commissionPerDonor?.message}
              >
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  placeholder="e.g. 500 (optional)"
                  {...register("commissionPerDonor", {
                    validate: (v) => {
                      if (v === "" || v === undefined) return true;
                      const n = Number(v);
                      if (Number.isNaN(n)) return "Enter a valid amount";
                      if (n < 0) return "Commission must be 0 or greater";
                      return true;
                    },
                  })}
                />
              </Field>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Optional. Amount this member earns for every donor they bring
                in. Tracked separately from a center's business rule.
              </p>
            </div>

            <div className="flex justify-end sm:col-span-2">
              <Button
                className="bg-primary text-black hover:text-white"
                type="submit"
                disabled={saving}
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" /> Save Member
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}