// src/components/center/CenterDetailsPanel.tsx
import { DetailField, DetailSection } from "@/components/DetailField";
import { formatRupees } from "@/lib/format";
import type { Center } from "@/types/center";

/** The expanded details block under a row of the Centers table. */
export function CenterDetailsPanel({ center }: { center: Center }) {
  const rule = center.businessRule;

  return (
    <div className="space-y-6">
      <DetailSection title="Center Information">
        <DetailField label="Center Name" value={center.centerName} />
        <DetailField label="Display Code" value={center.displayCode} />
        <DetailField label="Status" value={center.status} />
        <DetailField label="Doctor Name" value={center.doctorName} />
        <DetailField label="Counsellor Name" value={center.counsellorName} />
        <DetailField label="Contact Person" value={center.contactPerson} />
        <DetailField label="Mobile Number" value={center.mobileNumber} />
        <DetailField label="Email" value={center.email} />
      </DetailSection>

      <DetailSection title="Address">
        <DetailField label="Address" value={center.address} />
        <DetailField label="City" value={center.city} />
        <DetailField label="State" value={center.state} />
      </DetailSection>

      <DetailSection title="Business Rules">
        <DetailField
          label="Number of donors"
          value={
            rule?.creditLimit != null
              ? rule.creditLimit.toLocaleString("en-IN")
              : null
          }
        />
        <DetailField
          label="TCS %"
          value={rule?.tcs != null ? `${rule.tcs}%` : null}
        />
        <DetailField
          label="Agreed Price"
          value={rule?.costPerDonor != null ? formatRupees(rule.costPerDonor) : null}
        />
        <DetailField
          label="Policy charge included in Agreed Price"
          value={rule?.agreedPriceIncludesPolicy === true ? "Yes" : "No"}
        />
        <DetailField
          label="Cost/Donor"
          value={
            rule?.costPerDonorDocument != null
              ? formatRupees(rule.costPerDonorDocument)
              : null
          }
        />
      </DetailSection>
    </div>
  );
}