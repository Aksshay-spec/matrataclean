// src/components/bank/BankDetailsPanel.tsx
import { DetailField, DetailSection } from "@/components/DetailField";
import { formatDateTime } from "@/lib/format";
import type { Bank } from "@/types/bank";

/** The expanded "Bank Information" block under a row of the Banks table. */
export function BankDetailsPanel({ bank }: { bank: Bank }) {
  return (
    <DetailSection title="Bank Information">
      <DetailField label="Name" value={bank.name} />
      <DetailField label="Display Code" value={bank.displayCode} />
      <DetailField label="Role" value="Sub-Admin / Bank" />
      <DetailField label="Email" value={bank.email} />
      <DetailField label="Mobile Number" value={bank.phoneNumber} />
      <DetailField label="Address" value={bank.address} />
      <DetailField label="State" value={bank.state} />
      <DetailField label="City" value={bank.city} />
      <DetailField label="Active" value={bank.isActive} />
      <DetailField label="Created" value={formatDateTime(bank.createdAt)} />
      <DetailField label="Updated" value={formatDateTime(bank.updatedAt)} />
    </DetailSection>
  );
}