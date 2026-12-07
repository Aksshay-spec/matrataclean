// src/components/auth/AuthPageLayout.tsx
import type { ReactNode } from "react";
import { HeartPulse } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AppFooter } from "@/components/admin/AppFooter";

interface AuthPageLayoutProps {
  title: string;
  description: string;
  /** Icon inside the round badge. Defaults to the Matrata heart-pulse icon. */
  icon?: ReactNode;
  children: ReactNode;
}

/**
 * The page shell shared by Login, Forgot-password and Reset-password:
 * gradient background, centered card with logo badge, title, and footer.
 */
export function AuthPageLayout({
  title,
  description,
  icon,
  children,
}: AuthPageLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-primary/10 via-background to-background">
      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <Card className="w-full max-w-md border-border/60 shadow-xl">
          <CardHeader className="items-center text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30">
              {icon ?? <HeartPulse className="h-7 w-7" />}
            </div>
            <CardTitle className="text-2xl tracking-tight">{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent>{children}</CardContent>
        </Card>
      </div>
      <AppFooter />
    </div>
  );
}