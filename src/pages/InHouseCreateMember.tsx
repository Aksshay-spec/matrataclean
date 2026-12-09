// src/pages/InHouseCreateMember.tsx
// Admin → add an Agent or a Sub-Agent. The form itself is shared with the
// Agent's "add Sub-Agent" screen: see components/member/MemberCreateForm.tsx.
import { MemberCreateForm } from "@/components/member/MemberCreateForm";

export default function InHouseCreateMember() {
  return <MemberCreateForm variant="admin" />;
}