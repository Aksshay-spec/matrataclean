// src/components/center/CenterStatusSelect.tsx
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CENTER_STATUSES, type CenterStatus } from "@/types/center";

interface CenterStatusSelectProps {
  status: CenterStatus;
  updating: boolean;
  onChange: (status: CenterStatus) => void;
}

/** Status dropdown. Only reports a change, never the value it already has. */
export function CenterStatusSelect({
  status,
  updating,
  onChange,
}: CenterStatusSelectProps) {
  return (
    <Select
      value={status}
      disabled={updating}
      onValueChange={(next) => {
        if (next !== status) onChange(next as CenterStatus);
      }}
    >
      <SelectTrigger className="h-8 w-[130px] text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {CENTER_STATUSES.map((option) => (
          <SelectItem key={option} value={option} className="text-xs">
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}