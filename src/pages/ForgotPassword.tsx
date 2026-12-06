//src/pages/ForgotPassword.tsx
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, HeartPulse, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AppFooter } from "@/components/admin/AppFooter";
import { authService } from "@/services/authService";
import { toast } from "sonner";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!email) return setError("Email is required");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Enter a valid email");
    setError("");
    setLoading(true);
    try {
      await authService.forgotPassword(email.trim());
      setSent(true);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          "Could not process the request",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-primary/10 via-background to-background">
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md border-border/60 shadow-xl">
          <CardHeader className="items-center text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30">
              {sent ? (
                <MailCheck className="h-7 w-7" />
              ) : (
                <HeartPulse className="h-7 w-7" />
              )}
            </div>
            <CardTitle className="text-2xl tracking-tight">
              {sent ? "Check your email" : "Reset password"}
            </CardTitle>
            <CardDescription>
              {sent
                ? "If this is a registered admin account, a reset link has been sent to the admin email. The link is valid for 30 minutes."
                : "Enter your admin account email. A reset link will be sent to the admin email address."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {sent ? (
              <Button asChild className="w-full">
                <Link to="/login">Back to sign in</Link>
              </Button>
            ) : (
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
            )}
          </CardContent>
        </Card>
      </div>
      <AppFooter />
    </div>
  );
}