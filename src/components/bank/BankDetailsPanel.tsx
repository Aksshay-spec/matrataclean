// src/components/bank/BankDetailsPanel.tsx
import type { Bank } from "@/types/bank";

type FieldValue = string | boolean | null | undefined;

/** Shows "—" for empty values and Yes / No for booleans. */
function displayValue(value: FieldValue): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return value;
}

function formatDateTime(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (isNaN(date.getTime())) return "—";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Field({ label, value }: { label: string; value: FieldValue }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <span className="text-sm">{displayValue(value)}</span>
    </div>
  );
}

/** The expanded "Bank Information" block under a row of the Banks table. */
export function BankDetailsPanel({ bank }: { bank: Bank }) {
  return (
    <div className="space-y-3">
      <h4 className="border-b pb-1 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
        Bank Information
      </h4>
      <div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
        <Field label="Name" value={bank.name} />
        <Field label="Display Code" value={bank.displayCode} />
        <Field label="Role" value="Sub-Admin / Bank" />
        <Field label="Email" value={bank.email} />
        <Field label="Mobile Number" value={bank.phoneNumber} />
        <Field label="Address" value={bank.address} />
        <Field label="State" value={bank.state} />
        <Field label="City" value={bank.city} />
        <Field label="Active" value={bank.isActive} />
        <Field label="Created" value={formatDateTime(bank.createdAt)} />
        <Field label="Updated" value={formatDateTime(bank.updatedAt)} />
      </div>
    </div>
  );
}