// src/components/ReligionSelectField.tsx

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { RELIGION_OPTIONS } from "@/lib/religion";

export function ReligionSelectField({
  value,
  onChange,
}: {
  value?: string | null;
  onChange: (value: string) => void;
}) {
  return (
    <Select value={value ?? ""} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue placeholder="Select religion" />
      </SelectTrigger>

      <SelectContent>
        {RELIGION_OPTIONS.map((religion) => (
          <SelectItem key={religion} value={religion}>
            {religion}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}