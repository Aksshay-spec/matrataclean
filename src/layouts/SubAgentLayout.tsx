//src/layouts/SubAgentLayout.tsx
import { useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { useAuth } from "@/contexts/AuthContext";
import { SubAgentSidebar } from "@/components/subagent/SubAgentSidebar";
import { SubAgentTopBar } from "@/components/subagent/SubAgentTopBar";
import { SubAgentAppFooter } from "@/components/subagent/SubAgentAppFooter";

export default function SubAgentLayout({
  children,
}: {
  children?: React.ReactNode;
}) {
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
        <SubAgentSidebar />
        <SidebarInset className="flex min-h-screen flex-1 flex-col">
          <SubAgentTopBar />
          <main className="flex-1 p-4 sm:p-6">{children ?? <Outlet />}</main>
          <SubAgentAppFooter />
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
