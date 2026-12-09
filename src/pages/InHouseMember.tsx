// src/pages/InHouseMember.tsx
// Admin → every Agent and Sub-Agent. The screen itself is shared with the
// Agent's own Sub-Agent list: see components/member/MemberListPage.tsx.
import { MemberListPage } from "@/components/member/MemberListPage";

export default function InHouseMemberPage() {
  return <MemberListPage variant="admin" />;
}