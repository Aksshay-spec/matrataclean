// src/lib/bankFilters.ts
//
// Search / filter rules for the Banks list and the donor-assignment screen.
// Pure functions, so the pages stay free of filtering logic.
import type { Bank, DonorAssignment } from "@/types/bank";

// ── Banks list ──────────────────────────────────────────────────────────────

export type BankStatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

export const BANK_STATUS_FILTER_OPTIONS: {
  value: BankStatusFilter;
  label: string;
}[] = [
  { value: "ALL", label: "All Statuses" },
  { value: "ACTIVE", label: "Active" },
  { value: "INACTIVE", label: "Inactive" },
];

/** Filters by status, then by a free-text search over the main columns. */
export function filterBanks(
  banks: Bank[],
  search: string,
  status: BankStatusFilter,
): Bank[] {
  let result = banks;

  if (status !== "ALL") {
    result = result.filter((bank) =>
      status === "ACTIVE" ? bank.isActive : !bank.isActive,
    );
  }

  const query = search.trim().toLowerCase();
  if (query) {
    result = result.filter(
      (bank) =>
        bank.name.toLowerCase().includes(query) ||
        bank.displayCode?.toLowerCase().includes(query) ||
        bank.email?.toLowerCase().includes(query) ||
        bank.phoneNumber?.toLowerCase().includes(query) ||
        bank.city?.toLowerCase().includes(query),
    );
  }

  return result;
}

// ── Donor assignment ────────────────────────────────────────────────────────

/**
 * Which donors the assignment screen shows:
 *  - MATRATA: not assigned to any bank
 *  - THIS:    assigned to the bank being edited
 *  - OTHER:   assigned to a different bank
 *  - ALL:     everyone
 */
export type DonorViewFilter = "THIS" | "MATRATA" | "OTHER" | "ALL";

export const DONOR_VIEW_OPTIONS: { value: DonorViewFilter; label: string }[] = [
  { value: "MATRATA", label: "Matrata donors (unassigned)" },
  { value: "THIS", label: "Assigned to this bank" },
  { value: "OTHER", label: "Assigned to other banks" },
  { value: "ALL", label: "All donors" },
];

export function filterDonorAssignments(
  donors: DonorAssignment[],
  view: DonorViewFilter,
  search: string,
  bankId: string | undefined,
): DonorAssignment[] {
  let result = donors;

  if (view === "THIS") {
    result = result.filter((donor) => donor.bankId === bankId);
  } else if (view === "MATRATA") {
    result = result.filter((donor) => !donor.bankId);
  } else if (view === "OTHER") {
    result = result.filter((donor) => !!donor.bankId && donor.bankId !== bankId);
  }

  const query = search.trim().toLowerCase();
  if (query) {
    result = result.filter(
      (donor) =>
        donor.fullName.toLowerCase().includes(query) ||
        donor.displayCode.toLowerCase().includes(query) ||
        donor.mobileNumber?.toLowerCase().includes(query) ||
        donor.city?.toLowerCase().includes(query),
    );
  }

  return result;
}