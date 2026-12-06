// src/components/HeightSelectField.tsx
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  MIN_HEIGHT_FEET,
  MAX_HEIGHT_FEET,
  heightStringToFeetInches,
  feetInchesToHeightString,
} from "@/lib/height";

const FEET_OPTIONS = Array.from(
  { length: MAX_HEIGHT_FEET - MIN_HEIGHT_FEET + 1 },
  (_, i) => MIN_HEIGHT_FEET + i,
); // 3,4,5,6,7,8

const INCH_OPTIONS = Array.from({ length: 12 }, (_, i) => i); // 0–11

export function HeightSelectField({
  value,
  onChange,
}: {
  value?: string | null;
  onChange: (value: string) => void;
}) {
  const { feet, inches } = heightStringToFeetInches(value);

  const handleFeetChange = (feetStr: string) => {
    onChange(feetInchesToHeightString(parseInt(feetStr, 10), inches ?? 0));
  };

  const handleInchesChange = (inchesStr: string) => {
    onChange(
      feetInchesToHeightString(feet ?? MIN_HEIGHT_FEET, parseInt(inchesStr, 10)),
    );
  };

  return (
    <div className="grid grid-cols-2 gap-2">
      <Select value={feet != null ? String(feet) : ""} onValueChange={handleFeetChange}>
        <SelectTrigger>
          <SelectValue placeholder="Feet" />
        </SelectTrigger>
        <SelectContent>
          {FEET_OPTIONS.map((f) => (
            <SelectItem key={f} value={String(f)}>
              {f} ft
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={inches != null ? String(inches) : ""} onValueChange={handleInchesChange}>
        <SelectTrigger>
          <SelectValue placeholder="Inches" />
        </SelectTrigger>
        <SelectContent>
          {INCH_OPTIONS.map((i) => (
            <SelectItem key={i} value={String(i)}>
              {i} in
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}