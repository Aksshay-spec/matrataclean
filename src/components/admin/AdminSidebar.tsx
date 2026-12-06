//src/components/admin/AdminSidebar.tsx
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  LogOut,
  HeartPulse,
  DollarSign,
  ListFilter,
  ChevronRight,
  UploadCloud,
  FileText,
  Landmark,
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
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";

const items = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, exact: true },
  { title: "Donors", url: "/donors", icon: Users, exact: false },
  { title: "Centers", url: "/centers", icon: Users, exact: false },
  // NEW — Sub-Admin / Bank records (no login for banks)
  { title: "Banks", url: "/banks", icon: Landmark, exact: false },
  {
    title: "Donor Requests",
    url: "/admin/donor-requests",
    icon: Users,
    exact: false,
  },
  {
    title: "Document Requests",
    url: "/admin/document-requests",
    icon: FileText,
    exact: false,
  },
  {
    title: "Asssigned requests",
    url: "/admin/donor-requests-assignment",
    icon: ListFilter,
    exact: false,
  },
  {
    title: "Invoices",
    url: "/admin/bills-invoices",
    icon: DollarSign,
    exact: false,
  },
  {
    title: "SubAgent Donors",
    url: "/admin/donors-by-subagent",
    icon: Users,
    exact: false,
  },
  {
    title: "Policy Payments",
    url: "/admin/policy-payments",
    icon: DollarSign,
    exact: false,
  },
  {
    // NEW — /center/document-uploads
    title: "Document Uploads",
    url: "/admin/document-uploads",
    icon: UploadCloud,
    exact: false,
  },
];

// CHANGED — "InHouse" used to be a single link straight to
// /inhouse-members. It's now a collapsible group with two sub-links:
// the existing Members list, and the new Assign Sub-Agents page (where
// an Admin permanently places an existing Sub-Agent under an Agent).
const inHouseSubItems = [
  { title: "Members", url: "/inhouse-members" },
  { title: "Assign Sub-Agents", url: "/inhouse-members/assign-sub-agents" },
];

export function AdminSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { pathname } = useLocation();
  const { logout } = useAuth();

  const isActive = (url: string, exact: boolean) =>
    exact
      ? pathname === url
      : pathname === url || pathname.startsWith(url + "/");

  // The InHouse group itself is "active" (and should stay expanded by
  // default) whenever the current route is either of its two sub-links.
  const inHouseGroupActive = inHouseSubItems.some((sub) =>
    isActive(sub.url, false),
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <Link to="/dashboard" className="flex items-center gap-2 px-2 py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <HeartPulse className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <div className="text-base font-bold tracking-tight">Matrata</div>
              <div className="text-[10px] uppercase tracking-wider text-sidebar-foreground/70">
                IVF Donor Bank
              </div>
            </div>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Admin</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(item.url, item.exact)}
                  >
                    <Link to={item.url} className="flex items-center gap-2">
                      <item.icon className="h-4 w-4" />
                      {!collapsed && <span>{item.title}</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}

              {/* NEW — "InHouse" as a collapsible group instead of a
                  single link. When the sidebar itself is collapsed to
                  icon-only, the sub-links are hidden by
                  SidebarMenuSub/SidebarMenuSubButton's own
                  group-data-[collapsible=icon]:hidden styling, so the
                  parent row still behaves like a normal icon-only link
                  in that state. */}
              <Collapsible
                defaultOpen={inHouseGroupActive}
                className="group/collapsible"
                asChild
              >
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton isActive={inHouseGroupActive}>
                      <Users className="h-4 w-4" />
                      {!collapsed && (
                        <>
                          <span>InHouse</span>
                          <ChevronRight className="ml-auto h-4 w-4 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                        </>
                      )}
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {inHouseSubItems.map((sub) => (
                        <SidebarMenuSubItem key={sub.title}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={isActive(sub.url, false)}
                          >
                            <Link to={sub.url}>
                              <span>{sub.title}</span>
                            </Link>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border">
        <Button
          variant="ghost"
          className="w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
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