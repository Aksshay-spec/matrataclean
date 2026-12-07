// src/pages/ResetPassword.tsx
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthPageLayout } from "@/components/auth/AuthPageLayout";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { authService } from "@/services/authService";
import { getApiErrorMessage } from "@/lib/apiError";
import { validatePassword } from "@/lib/authValidation";

type ResetErrors = { password?: string; confirm?: string };

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<ResetErrors>({});

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const nextErrors: ResetErrors = {
      password: validatePassword(password),
      confirm: confirm !== password ? "Passwords do not match" : undefined,
    };
    setErrors(nextErrors);
    if (nextErrors.password || nextErrors.confirm) return;

    setLoading(true);
    try {
      await authService.resetPassword(token, password);
      toast.success("Password reset successfully. Please sign in.");
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Password reset failed"));
    } finally {
      setLoading(false);
    }
  };

  // No ?token= in the URL -> the link is broken.
  if (!token) {
    return (
      <AuthPageLayout
        title="Set a new password"
        description="This reset link is invalid. Please request a new one."
      >
        <Button asChild className="w-full">
          <Link to="/forgot-password">Request a new link</Link>
        </Button>
      </AuthPageLayout>
    );
  }

  return (
    <AuthPageLayout
      title="Set a new password"
      description="Choose a new password for your admin account."
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <PasswordInput
            id="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            visible={showPasswords}
            onVisibleChange={setShowPasswords}
          />
          {errors.password && (
            <p className="text-xs text-destructive">{errors.password}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="confirm">Confirm password</Label>
          {/* Follows the show/hide button of the field above. */}
          <Input
            id="confirm"
            type={showPasswords ? "text" : "password"}
            placeholder="••••••••"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
          />
          {errors.confirm && (
            <p className="text-xs text-destructive">{errors.confirm}</p>
          )}
        </div>

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving…
            </>
          ) : (
            "Reset password"
          )}
        </Button>

        <Link
          to="/login"
          className="block text-center text-sm font-medium text-primary hover:underline"
        >
          Back to sign in
        </Link>
      </form>
    </AuthPageLayout>
  );
}