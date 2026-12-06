//src/layouts/CenterLayout.tsx
import { useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { CenterSidebar } from "@/components/center/CenterSidebar";
import { TopBar } from "@/components/center/TopBar";
import { AppFooter } from "@/components/center/AppFooter";
import { useAuth } from "@/contexts/AuthContext";

export default function CenterLayout({ children }: { children?: React.ReactNode }) {
  const { user, isReady } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isReady && !user) navigate("/login", { replace: true });
  }, [isReady, user, navigate]);

  if (!isReady || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
        Loading…
      </div>
    );
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-muted/30">
        <CenterSidebar />
        <SidebarInset className="flex min-h-screen flex-1 flex-col">
          <TopBar />
          <main className="flex-1 p-4 sm:p-6">
            {children ?? <Outlet />}
          </main>
          <AppFooter />
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}