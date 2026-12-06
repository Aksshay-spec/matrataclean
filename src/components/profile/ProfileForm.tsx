// frontend/src/components/profile/ProfileForm.tsx
import { useEffect, useState, type ReactNode } from "react";
import { useForm, Controller, type SubmitHandler } from "react-hook-form";
import { Eye, EyeOff, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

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

import { profileService, type Profile } from "@/services/profileService";
import { INDIA_STATES, getCitiesForState } from "@/data/indiaStatesCities";

// ── Field wrapper (same pattern used across the app's create forms) ──────
function Field({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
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

const PASSWORD_RULE_REGEX =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/;
const PASSWORD_RULE_MESSAGE =
  "Min 6 characters, with 1 uppercase, 1 lowercase, 1 number & 1 special character";

// ── Editable fields: phoneNumber, password, state, city, address ────────
type FormValues = {
  phoneNumber: string;
  password: string;
  state: string;
  city: string;
  address: string;
};

const ROLE_LABELS: Record<Profile["role"], string> = {
  ADMIN: "Admin",
  AGENT: "Agent",
  SUB_AGENT: "Sub-Agent",
  CENTER: "Center",
};

/**
 * Role-agnostic profile page body. Used identically by the Admin, Center,
 * Agent and Sub-Agent profile pages — each page just renders
 * <ProfileForm /> inside its own layout/route.
 *
 * displayCode, name, email and role are shown pre-filled but disabled
 * (read-only). Phone Number, Password, State, City and Address are all
 * editable — "Update" persists whichever of these were changed.
 */
export function ProfileForm({ title = "Profile" }: { title?: string }) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({
    mode: "onBlur",
    defaultValues: {
      phoneNumber: "",
      password: "",
      state: "",
      city: "",
      address: "",
    },
  });

  const selectedState = watch("state");
  const cityOptions = getCitiesForState(selectedState);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const data = await profileService.getMyProfile();
        if (!active) return;

        setProfile(data);
        reset({
          phoneNumber: data.phoneNumber ?? "",
          password: "",
          state: data.state ?? "",
          city: data.city ?? "",
          address: data.address ?? "",
        });
      } catch {
        if (active) toast.error("Failed to load profile");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [reset]);

  const onSubmit: SubmitHandler<FormValues> = async (data) => {
    setSaving(true);
    try {
      const updated = await profileService.updateMyProfile({
        phoneNumber: data.phoneNumber || undefined,
        password: data.password || undefined,
        state: data.state,
        city: data.city,
        address: data.address,
      });
      setProfile(updated);
      // Never keep a typed password value hanging around after a
      // successful save.
      setValue("password", "");
      toast.success("Profile updated successfully");
    } catch (err) {
      toast.error((err as Error).message || "Failed to update profile");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto flex max-w-2xl items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>

      <Card>
        <CardHeader>
          <CardTitle>Profile details</CardTitle>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="grid gap-5 sm:grid-cols-2"
            noValidate
          >
            {/* ── Read-only identity fields ─────────────────────────── */}
            <Field label="Display Code">
              <Input value={profile?.displayCode ?? ""} disabled />
            </Field>

            <Field label="Role">
              <Input
                value={profile ? ROLE_LABELS[profile.role] : ""}
                disabled
              />
            </Field>

            <div className="sm:col-span-2">
              <Field label="Name">
                <Input value={profile?.name ?? ""} disabled />
              </Field>
            </div>

            <div className="sm:col-span-2">
              <Field label="Email">
                <Input value={profile?.email ?? "—"} disabled />
              </Field>
            </div>

            {/* ── Editable fields ────────────────────────────────────── */}
            <Field
              label="Phone Number"
              error={errors.phoneNumber?.message}
              required
            >
              <Input
                inputMode="numeric"
                maxLength={10}
                placeholder="10-digit mobile number"
                {...register("phoneNumber", {
                  validate: (v) =>
                    /^\d{10}$/.test(v) ||
                    "Enter a valid 10-digit mobile number",
                })}
              />
            </Field>

            <Field label="Password" error={errors.password?.message}>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Leave blank to keep current password"
                  className="pr-9"
                  {...register("password", {
                    validate: (v) => {
                      if (!v) return true;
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

            <p className="text-xs text-muted-foreground sm:col-span-2 -mt-2">
              {PASSWORD_RULE_MESSAGE}. Leave blank to keep your current
              password.
            </p>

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
                    onValueChange={(value) => field.onChange(value)}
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

            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Updating...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" /> Update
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