//src/routes/index.tsx
import { Navigate, type RouteObject } from "react-router-dom";
import AdminLayout from "@/layouts/AdminLayout";
import Login from "@/pages/Login";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import Donors from "@/pages/Donors";
import DonorCreate from "@/pages/DonorCreate";
import Profile from "@/pages/Profile";
import Settings from "@/pages/Settings";
import NotFound from "@/pages/NotFound";
import RootRedirect from "@/pages/RootRedirect";
import Centers from "@/pages/Centers";
import CenterCreate from "@/pages/CenterCreate";
import Unauthorized from "@/pages/Unauthorized";
import PrivateRoute from "@/components/PrivateRoute";
import DashboardRouter from "@/pages/DashboardRouter";
import CenterLayout from "@/layouts/CenterLayout";
import DonorRequests from "@/pages/center/DonorRequests";
import DocumentRequests from "@/pages/center/DocumentRequests";
import CenterAddDonor from "@/pages/center/CenterAddDonor";
import CenterDonors from "@/pages/center/CenterDonors";
import AdminDonorRequests from "@/pages/AdminDonorRequests";
import AdminDocumentRequests from "@/pages/AdminDocumentRequests";
import DocumentPlatformCharge from "@/pages/center/DocumentPlatformCharge";
import DocumentPolicyCharge from "@/pages/center/DocumentPolicyCharge";
import DocumentSuccess from "@/pages/center/DocumentSuccess";
import DocumentPolicyUpload from "@/pages/center/DocumentPolicyUpload";
import AgentCreate from "@/pages/AgentCreate";
import SubAgentCreate from "@/pages/SubAgentCreate";
import SubAgents from "@/pages/SubAgents";
import Agents from "@/pages/Agents";
import CenterEdit from "@/pages/CenterEdit";
import AdminApproveDonorRequest from "@/pages/AdminApproveDonorRequest";
import AdminPolicyDocumentReview from "@/pages/AdminPolicyDocumentReview";
import AdminPaymentsAndBills from "@/pages/PaymentsAndBills";
import PaymentsAndBills from "@/pages/center/CenterPaymentsAndBills";
import SubAgentDonors from "@/pages/subAgent/SubAgentDonors";
import SubAgentCreateDonor from "@/pages/subAgent/SubAgentCreateDonor";
import SubAgentLayout from "@/layouts/SubAgentLayout";
import SubAgentAccountDetails from "@/pages/subAgent/SubAgentAccountDetails";
import SubAgentDonorRequests from "@/pages/subAgent/SubAgentDonorRequests";
import SubAgentAccountList from "@/pages/subAgent/SubAgentAccountList";
import AdminAssignSubAgent from "@/pages/AdminAssignSubAgent";
import AdminAssignUnAssignDonorRequest from "@/pages/AdminAssignUnAssignDonorRequest";
import AdminFilterAssignSubAgent from "@/pages/AdminFilterAssignSubAgent";
import InHouseCreateMember from "@/pages/InHouseCreateMember";
import InHouseMemberPage from "@/pages/InHouseMember";
import Banks from "@/pages/Banks";
import BankForm from "@/pages/BankForm";
import BankDonors from "@/pages/BankDonors";
// import BankRequests from "@/pages/BankRequests";
// import BankMembers from "@/pages/BankMembers";
import BillsAndInvoices from "@/pages/BillsAndInvoices";
import CenterBillsAndInvoices from "@/pages/center/CenterBillsAndInvoices";
import AgentDonors from "@/pages/agent/AgentDonors";
import AgentDonorCreate from "@/pages/agent/AgentDonorCreate";
import AgentLayout from "@/layouts/AgentLayout";
import SubAgentCreation from "@/pages/agent/SubAgentCreation";
import SubAgentsPage from "@/pages/agent/SubAgents";
import DonorBySubAgent from "@/pages/DonorBySubAgent";
import AgentDonorBySubAgent from "@/pages/agent/AgentDonorBySubAgent";
import CenterDonorRequestStatus from "@/pages/center/CenterDonorRequestStatus";
import PolicyPayments from "@/pages/PolicyPayments";
import AdminDocumentPolicyCharge from "@/pages/AdminDocumentPolicyCharge";
import CenterProfile from "@/pages/center/CenterProfile";
import AgentProfile from "@/pages/agent/AgentProfile";
import SubAgentProfile from "@/pages/subAgent/SubAgentProfile";
import DocumentPlatformChargeGate from "@/pages/center/DocumentPlatformChargeGate";
import CenterDocumentUploads from "@/pages/center/CenterDocumentUploads";
import AdminDocumentUploads from "@/pages/AdminDocumentUploads";
import CenterDocumentUpload from "@/pages/center/CenterDocumentUpload";
import DonorEdit from "@/pages/DonorEdit";
import AdminAssignSubAgentToAgent from "@/pages/AdminAssignSubAgentToAgent";

export const routes: RouteObject[] = [
  { path: "/", element: <RootRedirect /> },
  { path: "/login", element: <Login /> },
  { path: "/forgot-password", element: <ForgotPassword /> },
  { path: "/reset-password", element: <ResetPassword /> },
  { path: "/unauthorized", element: <Unauthorized /> },

  // Single dashboard route for ALL authenticated roles.
  // DashboardRouter internally picks Admin vs Center dashboard + layout.
  {
    element: <PrivateRoute />,
    children: [{ path: "/dashboard", element: <DashboardRouter /> }],
  },

  // All authenticated users (non-dashboard admin-layout pages)
  {
    element: <PrivateRoute />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { path: "/profile", element: <Profile /> },
          { path: "/settings", element: <Settings /> },
        ],
      },
    ],
  },

  // ADMIN + AGENT only
  {
    element: <PrivateRoute allowedRoles={["ADMIN"]} />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { path: "/donors", element: <Donors /> },
          { path: "/donors/create", element: <DonorCreate /> },
          { path: "/donors/edit/:id", element: <DonorEdit /> },
          { path: "/centers", element: <Centers /> },
          { path: "/centers/create", element: <CenterCreate /> },
          { path: "/centers/edit/:id", element: <CenterEdit /> },
          { path: "/admin/donor-requests", element: <AdminDonorRequests /> },
          {
            path: "/admin/document-requests",
            element: <AdminDocumentRequests />,
          },
          { path: "/inhouse-members/create", element: <InHouseCreateMember /> },
          { path: "/inhouse-members", element: <InHouseMemberPage /> },
          { path: "/banks", element: <Banks /> },
          { path: "/banks/create", element: <BankForm /> },
          { path: "/banks/edit/:id", element: <BankForm /> },
          { path: "/banks/:id/donors", element: <BankDonors /> },
          // { path: "/banks/:id/requests", element: <BankRequests /> },
          // { path: "/banks/:id/members", element: <BankMembers /> },
                    {
            path: "/inhouse-members/assign-sub-agents",
            element: <AdminAssignSubAgentToAgent />,
          },
          { path: "/agents/create", element: <AgentCreate /> },
          { path: "/sub-agents/create", element: <SubAgentCreate /> },
          { path: "/agents", element: <Agents /> },
          { path: "/sub-agents", element: <SubAgents /> },
          {
            path: "/admin/donor-requests/:id/approve",
            element: <AdminApproveDonorRequest />,
          },
          {
            path: "/admin/document-requests/:id/review",
            element: <AdminPolicyDocumentReview />,
          },
          { path: "/admin/payments-bills", element: <AdminPaymentsAndBills /> },
          { path: "/admin/bills-invoices", element: <BillsAndInvoices /> },
          {
            path: "/admin/donor-requests-assignment",
            element: <AdminAssignUnAssignDonorRequest />,
          },
          {
            path: "/admin/donor-requests/assign-subagent",
            element: <AdminAssignSubAgent />,
          },
          {
            path: "admin/donor-requests-assignment/filter",
            element: <AdminFilterAssignSubAgent />,
          },
          {
            path: "/admin/donors-by-subagent",
            element: <DonorBySubAgent scope="admin" />,
          },
          {
            path: "/admin/policy-payments",
            element: <PolicyPayments />,
          },
          {
            path: "/admin/policy-payments/:documentRequestId/pay",
            element: <AdminDocumentPolicyCharge />,
          },
          {
            path: "/admin/document-uploads",
            element: <AdminDocumentUploads />,
          },
        ],
      },
    ],
  },

  // Center
  {
    element: <PrivateRoute allowedRoles={["CENTER"]} />,
    children: [
      {
        element: <CenterLayout />,
        children: [
          { path: "/center/donor-requests", element: <DonorRequests /> },
          {
            path: "/center/document-requests",
            element: <DocumentRequests />,
          },
          {
            // NEW — same rows as the "Document Requests" tab above, but
            // with an Upload / Re-upload flow for a document the center
            // itself uploads (stored in ImageKit).
            path: "/center/document-uploads",
            element: <CenterDocumentUploads />,
          },
          {
            path: "/center/document-uploads/:id/upload",
            element: <CenterDocumentUpload />,
          },
          { path: "/center/add-donor", element: <CenterAddDonor /> },
          { path: "/center/donors", element: <CenterDonors /> },
          {
            path: "/center/donor-requests/document/:id/platform-charge",
            element: <DocumentPlatformCharge />,
          },
          {
            // NEW — pre-payment gate: credit-limit summary + policy
            // inclusion messaging, shown before the Cashfree flow above.
            path: "/center/donor-requests/document/:id/platform-charge-gate",
            element: <DocumentPlatformChargeGate />,
          },
          {
            path: "/center/donor-requests/document/:id/policy-charge",
            element: <DocumentPolicyCharge />,
          },
          {
            path: "/center/donor-requests/document/:id/success",
            element: <DocumentSuccess />,
          },
          {
            path: "/center/donor-requests/document/:id/policy-upload",
            element: <DocumentPolicyUpload />,
          },
          {
            path: "/center/payments-bills",
            element: <PaymentsAndBills />,
          },
          {
            path: "/center/bills-invoices",
            element: <CenterBillsAndInvoices />,
          },
          {
            path: "/center/donors-by-subagent",
            element: <DonorBySubAgent scope="center" />,
          },
          {
            path: "/center/donor-requests/status",
            element: <CenterDonorRequestStatus />,
          },
          { path: "/center/profile", element: <CenterProfile /> },
        ],
      },
    ],
  },
  //AGENT
  {
    element: <PrivateRoute allowedRoles={["AGENT"]} />,
    children: [
      {
        element: <AgentLayout />,
        children: [
          { path: "/agent/donors", element: <AgentDonors /> },
          {
            path: "/agent/donors/create",
            element: <AgentDonorCreate />,
          },
          { path: "/agent/sub-agents", element: <SubAgentsPage /> },
          {
            path: "/agent/sub-agents/create",
            element: <SubAgentCreation />,
          },
          { path: "/agent/donors-by-subagent", element: <AgentDonorBySubAgent /> },
          { path: "/agent/profile", element: <AgentProfile /> },
        ],
      },
    ],
  },

  // SUB_AGENT
  {
    element: <PrivateRoute allowedRoles={["SUB_AGENT"]} />,
    children: [
      {
        element: <SubAgentLayout />,
        children: [
          { path: "/sub-agent/donors", element: <SubAgentDonors /> },
          {
            path: "/sub-agent/donors/create",
            element: <SubAgentCreateDonor />,
          },
          {
            path: "/sub-agent/account-details/list",
            element: <SubAgentAccountList />,
          },
          {
            path: "/sub-agent/account-details",
            element: <SubAgentAccountDetails />,
          },
          {
            path: "/sub-agent/donor-requests",
            element: <SubAgentDonorRequests />,
          },
          { path: "/sub-agent/profile", element: <SubAgentProfile /> },
        ],
      },
    ],
  },

  // Back-compat redirects
  { path: "/admin", element: <Navigate to="/dashboard" replace /> },
  { path: "/admin/donors", element: <Navigate to="/donors" replace /> },
  {
    path: "/admin/donors/create",
    element: <Navigate to="/donors/create" replace />,
  },
  { path: "*", element: <NotFound /> },
];