//src/components/center/CenterSidebar.tsx
import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Clipboard,
  LogOut,
  HeartPulse,
  Users,
  DollarSign,
  UploadCloud,
  FileText,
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

const items = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard, exact: true },
  // { title: "Donors", url: "/donors", icon: Users, exact: false },
  {
    title: "Donor Requests",
    url: "/center/donor-requests",
    icon: Clipboard,
    exact: false,
  },
  {
    title: "Document Requests",
    url: "/center/document-requests",
    icon: FileText,
    exact: false,
  },
  {
    title: "Donors",
    url: "/center/donors",
    icon: Users,
    exact: false,
  },
  {
    // NEW — /center/document-uploads
    title: "Document Uploads",
    url: "/center/document-uploads",
    icon: UploadCloud,
    exact: false,
  },
  {
      title: "Invoices",
      url: "/center/bills-invoices",
      icon: DollarSign,
      exact: false,
    },
];

export function CenterSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { pathname } = useLocation();
  const { logout } = useAuth();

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
          <SidebarGroupLabel>Center</SidebarGroupLabel>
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