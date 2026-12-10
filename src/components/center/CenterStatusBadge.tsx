// src/components/center/CenterStatusBadge.tsx
import { Badge } from "@/components/ui/badge";
import type { CenterStatus } from "@/types/center";

const VARIANT_BY_STATUS = {
  ACTIVE: "default",
  PENDING: "secondary",
  INACTIVE: "outline",
  SUSPENDED: "destructive",
} as const;

export function CenterStatusBadge({ status }: { status: CenterStatus }) {
  return (
    <Badge variant={VARIANT_BY_STATUS[status] ?? "secondary"}>
      {status ?? "—"}
    </Badge>
  );
}