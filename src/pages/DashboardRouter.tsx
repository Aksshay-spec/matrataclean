//src/pages/DashboardRouter.tsx
import { useAuth } from "@/contexts/AuthContext";
import AdminLayout from "@/layouts/AdminLayout";
import CenterLayout from "@/layouts/CenterLayout";
import Dashboard from "@/pages/Dashboard";
import CenterDashboard from "@/pages/center/CenterDashboard";
import SubAgentDashboard from "./subAgent/SubAgentDashboard";
import SubAgentLayout from "@/layouts/SubAgentLayout";
import AgentLayout from "@/layouts/AgentLayout";
import AgentDashboard from "./agent/AgentDashboard";

// Single source of truth for "/dashboard". Previously routes/index.tsx
// had TWO separate route entries for the path "/dashboard" — one inside
// AdminLayout (no role restriction) and one inside CenterLayout
// (CENTER only). React Router's useRoutes matches the FIRST route config
// with a matching path, regardless of role — so the AdminLayout one
// (which came first in the array) always won, and the CENTER block was
// unreachable. This component replaces both: one route, one decision
// point, based on the actual logged-in user's role.
export default function DashboardRouter() {
  const { user } = useAuth();

  if (user?.role === "CENTER") {
    return (
      <CenterLayout>
        <CenterDashboard />
      </CenterLayout>
    );
  } else if (user?.role === "AGENT") {
    return (
      <AgentLayout>
        <AgentDashboard />
      </AgentLayout>
    );
  } else if (user?.role === "SUB_AGENT") {
    return (
      <SubAgentLayout>
        <SubAgentDashboard />
      </SubAgentLayout>
    );
  }

  return (
    <AdminLayout>
      <Dashboard />
    </AdminLayout>
  );
}
