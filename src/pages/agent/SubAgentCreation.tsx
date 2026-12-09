// src/pages/agent/SubAgentCreation.tsx
// Agent → add a Sub-Agent under yourself. The form itself is shared with the
// admin's "add member" screen: see components/member/MemberCreateForm.tsx.
import { MemberCreateForm } from "@/components/member/MemberCreateForm";

export default function SubAgentCreation() {
  return <MemberCreateForm variant="agent" />;
}