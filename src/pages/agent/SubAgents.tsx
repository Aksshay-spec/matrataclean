// src/pages/agent/SubAgents.tsx
// Agent → the Sub-Agents that belong to the logged-in Agent. The screen itself
// is shared with the admin's member list: see components/member/MemberListPage.tsx.
import { MemberListPage } from "@/components/member/MemberListPage";

export default function SubAgents() {
  return <MemberListPage variant="agent" />;
}