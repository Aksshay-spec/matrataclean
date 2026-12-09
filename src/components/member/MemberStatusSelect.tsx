// src/components/member/MemberStatusSelect.tsx
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const STATUS_OPTIONS = ["ACTIVE", "INACTIVE"] as const;

interface MemberStatusSelectProps {
  isActive: boolean;
  updating: boolean;
  onChange: (isActive: boolean) => void;
}

/** ACTIVE / INACTIVE dropdown. Only reports a change, never the same value. */
export function MemberStatusSelect({
  isActive,
  updating,
  onChange,
}: MemberStatusSelectProps) {
  return (
    <Select
      value={isActive ? "ACTIVE" : "INACTIVE"}
      disabled={updating}
      onValueChange={(status) => {
        const nextIsActive = status === "ACTIVE";
        if (nextIsActive !== isActive) onChange(nextIsActive);
      }}
    >
      <SelectTrigger className="h-8 w-[130px] text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUS_OPTIONS.map((status) => (
          <SelectItem key={status} value={status} className="text-xs">
            {status}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}