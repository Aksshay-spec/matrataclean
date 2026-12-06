// frontend/src/pages/AgentCreate.tsx
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm, type SubmitHandler } from "react-hook-form";
import { ArrowLeft, Loader2, Save } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { agentService } from "@/services/agentService";
import { toast } from "sonner";

// ── Form field types ─────────────────────────────────────────────────────
type FormValues = {
  name: string;
  email: string;
  phoneNumber: string;
  password: string;
};

const defaultValues: FormValues = {
  name: "",
  email: "",
  phoneNumber: "",
  password: "",
};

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
export default function AgentCreate() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    formState: { errors },
  } = useForm<FormValues>({
    mode: "onBlur",
    defaultValues,
  });

  const onSubmit: SubmitHandler<FormValues> = async (data) => {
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
      const existing = await agentService.checkContactExists({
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

      await agentService.create({
        name: data.name,
        email: data.email || undefined,
        phoneNumber: data.phoneNumber || undefined,
        password: data.password,
      });

      toast.success("Agent added successfully");
      navigate("/agents");
    } catch (err) {
      toast.error((err as Error).message || "Failed to save agent");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link to="/agents">
            <ArrowLeft className="mr-1 h-4 w-4" /> Back to Agents
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add New Agent</CardTitle>
        </CardHeader>

        <CardContent>
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="grid gap-5 sm:grid-cols-2"
            noValidate
          >
            <div className="sm:col-span-2">
              <Field label="Full Name" error={errors.name?.message} required>
                <Input
                  placeholder="Agent's full name"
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

            <Field label="Password" error={errors.password?.message} required>
              <Input
                type="password"
                placeholder="At least 6 characters"
                {...register("password", {
                  validate: (v) => {
                    if (!v) return "Password is required";
                    if (v.length < 6)
                      return "Password must be at least 6 characters";
                    return true;
                  },
                })}
              />
            </Field>

            <p className="text-xs text-muted-foreground sm:col-span-2 -mt-2">
              The agent will be required to set a new password on first
              login.
            </p>

            <div className="flex justify-end sm:col-span-2">
              <Button className="bg-primary text-black hover:text-white" type="submit" disabled={saving}>
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" /> Save Agent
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