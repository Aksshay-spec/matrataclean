// src/components/bank/BankImageField.tsx
import type { ChangeEvent } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { BankFormField } from "@/components/bank/BankFormField";
import { BANK_IMAGE_TYPES, getBankImageError } from "@/lib/bankImage";

interface BankImageFieldProps {
  label: string;
  /** The file picked so far (not yet saved), or null. */
  file: File | null;
  onChange: (file: File | null) => void;
}

/** A JPG / PNG file picker with a "remove selected" link. */
export function BankImageField({ label, file, onChange }: BankImageFieldProps) {
  const handlePick = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0] ?? null;
    event.target.value = ""; // allow picking the same file again
    if (!picked) return;

    const error = getBankImageError(picked);
    if (error) {
      toast.error(error);
      return;
    }
    onChange(picked);
  };

  return (
    <BankFormField label={label}>
      <Input
        type="file"
        accept={BANK_IMAGE_TYPES.join(",")}
        onChange={handlePick}
      />
      {file && (
        <button
          type="button"
          className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          onClick={() => onChange(null)}
        >
          <X className="h-3 w-3" /> Remove selected ({file.name})
        </button>
      )}
    </BankFormField>
  );
}