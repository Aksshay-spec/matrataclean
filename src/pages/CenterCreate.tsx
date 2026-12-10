// src/pages/CenterCreate.tsx
// Admin → add a center. The form itself is shared with the edit screen:
// see components/center/CenterForm.tsx.
import { CenterForm } from "@/components/center/CenterForm";

export default function CenterCreate() {
  return <CenterForm mode="create" />;
}