// src/components/subagent/SubAgentSidebar.tsx
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  LogOut,
  HeartPulse,
  DollarSignIcon,
  ClipboardList,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { subAgentDonorCountService } from "@/services/subAgent/subAgentDonorService";

const items = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, exact: true },
  {
    title: "Requests",
    url: "/sub-agent/donor-requests",
    icon: ClipboardList,
    exact: false,
  },
  { title: "Donors", url: "/sub-agent/donors", icon: Users, exact: false },
  {
    title: "Account List",
    url: "/sub-agent/account-details/list",
    icon: DollarSignIcon,
    exact: false,
  },
];

export function SubAgentSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { pathname } = useLocation();
  const { logout } = useAuth();

  // Count of assigned requests this sub-agent hasn't added a single
  // donor for yet. Drops by one the moment their first donor for a
  // given request is saved. Refetched whenever the route changes so it
  // stays fresh after coming back from the "Add Donor" flow (which
  // navigates to /sub-agent/donor-requests on save).
  const [zeroDonorCount, setZeroDonorCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    subAgentDonorCountService
  .getZeroDonorRequestCount()
  .then((count) => {
    if (!cancelled) setZeroDonorCount(count);
  })
  .catch(() => {
    if (!cancelled) setZeroDonorCount(null);
  });

    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const isActive = (url: string, exact: boolean) =>
    exact
      ? pathname === url
      : pathname === url || pathname.startsWith(url + "/");

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b">
        <Link to="/dashboard" className="flex items-center gap-2 px-2 py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <HeartPulse className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <div className="text-base font-bold tracking-tight">Matrata</div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                IVF Donor Bank
              </div>
            </div>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Sub-Agent</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(item.url, item.exact)}
                  >
                    <Link
                      to={item.url}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {!collapsed && <span>{item.title}</span>}
                      </span>
                      {item.title === "Requests" &&
                        !collapsed &&
                        !!zeroDonorCount && (
                          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-black">
                            {zeroDonorCount}
                          </span>
                        )}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t">
        <Button
          variant="ghost"
          className="w-full justify-start gap-2"
          onClick={() => {
            // FIXED — see admin/TopBar.tsx for the full explanation.
            // Calling logout() and then navigate("/login") separately
            // raced logout()'s own internal navigation (it only fires
            // once the user is truly cleared), causing a
            // login → dashboard → login flicker. logout() already
            // handles navigation itself.
            logout();
          }}
        >
          <LogOut className="h-4 w-4" />
          {!collapsed && <span>Logout</span>}
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}