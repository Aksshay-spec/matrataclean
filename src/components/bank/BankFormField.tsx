// src/components/bank/BankFormField.tsx
import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";

interface BankFormFieldProps {
  label: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
}

/** Label + input + error message, used by every field of the bank form. */
export function BankFormField({
  label,
  error,
  required,
  children,
}: BankFormFieldProps) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}