// src/pages/DashboardRouter.tsx
import { useAuth } from "@/contexts/AuthContext";
import AdminLayout from "@/layouts/AdminLayout";
import AgentLayout from "@/layouts/AgentLayout";
import CenterLayout from "@/layouts/CenterLayout";
import SubAgentLayout from "@/layouts/SubAgentLayout";
import Dashboard from "@/pages/Dashboard";
import AgentDashboard from "@/pages/agent/AgentDashboard";
import CenterDashboard from "@/pages/center/CenterDashboard";
import SubAgentDashboard from "@/pages/subAgent/SubAgentDashboard";

/**
 * The single route for "/dashboard". It shows the layout + dashboard that
 * belong to the logged-in user's role (admin dashboard is the default).
 *
 * Keep it as ONE route: if "/dashboard" were declared several times in the
 * route table, React Router would always use the first match and the other
 * roles' dashboards would never be reachable.
 */
export default function DashboardRouter() {
  const { user } = useAuth();

  switch (user?.role) {
    case "CENTER":
      return (
        <CenterLayout>
          <CenterDashboard />
        </CenterLayout>
      );
    case "AGENT":
      return (
        <AgentLayout>
          <AgentDashboard />
        </AgentLayout>
      );
    case "SUB_AGENT":
      return (
        <SubAgentLayout>
          <SubAgentDashboard />
        </SubAgentLayout>
      );
    default:
      return (
        <AdminLayout>
          <Dashboard />
        </AdminLayout>
      );
  }
}