// src/pages/ForgotPassword.tsx
import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthPageLayout } from "@/components/auth/AuthPageLayout";
import { authService } from "@/services/authService";
import { getApiErrorMessage } from "@/lib/apiError";
import { validateEmail } from "@/lib/authValidation";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();

    const trimmedEmail = email.trim();
    const validationError = validateEmail(trimmedEmail);
    setError(validationError ?? "");
    if (validationError) return;

    setLoading(true);
    try {
      await authService.forgotPassword(trimmedEmail);
      setSent(true);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not process the request"));
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <AuthPageLayout
        icon={<MailCheck className="h-7 w-7" />}
        title="Check your email"
        description="If this is a registered admin account, a reset link has been sent to the admin email. The link is valid for 30 minutes."
      >
        <Button asChild className="w-full">
          <Link to="/login">Back to sign in</Link>
        </Button>
      </AuthPageLayout>
    );
  }

  return (
    <AuthPageLayout
      title="Reset password"
      description="Enter your admin account email. A reset link will be sent to the admin email address."
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="you@matrata.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
          />
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending…
            </>
          ) : (
            "Send reset link"
          )}
        </Button>

        <Link
          to="/login"
          className="flex items-center justify-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          <ArrowLeft className="h-4 w-4" /> Back to sign in
        </Link>
      </form>
    </AuthPageLayout>
  );
}