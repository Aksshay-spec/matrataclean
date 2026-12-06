import { useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { TopBar } from "@/components/admin/TopBar";
import { AppFooter } from "@/components/admin/AppFooter";
import { useAuth } from "@/contexts/AuthContext";
import { BankThemeProvider } from "@/contexts/BankThemeContext";

export default function AdminLayout({ children }: { children?: React.ReactNode }) {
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
    <BankThemeProvider>
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-muted/30">
        <AdminSidebar />
        <SidebarInset className="flex min-h-screen min-w-0 flex-1 flex-col">
          <TopBar />
          <main className="min-w-0 flex-1 overflow-x-hidden p-4 sm:p-6">
            {children ?? <Outlet />}
          </main>
          <AppFooter />
        </SidebarInset>
      </div>
    </SidebarProvider>
    </BankThemeProvider>
  );
}