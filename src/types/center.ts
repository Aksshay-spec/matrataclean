// src/types/center.ts

export const CENTER_STATUSES = [
  "PENDING",
  "ACTIVE",
  "INACTIVE",
  "SUSPENDED",
] as const;

/**
 * PENDING   - registered, waiting for admin approval (cannot log in yet)
 * ACTIVE    - approved, can log in
 * INACTIVE  - switched off by the admin
 * SUSPENDED - rejected / blocked
 */
export type CenterStatus = (typeof CENTER_STATUSES)[number];

/** Pricing and credit rules agreed with a center. */
export type BusinessRule = {
  id?: string;
  /** Shown in the UI as "Number of donors" / "Credit". */
  creditLimit?: number | null;
  tcs?: number | null;
  /** Shown in the UI as the "Agreed Price". */
  costPerDonor?: number | null;
  /** Shown in the UI as "Cost Per Donor". */
  costPerDonorDocument?: number | null;
  /** Whether the Agreed Price already includes the policy charge. */
  agreedPriceIncludesPolicy?: boolean | null;
};

export type Center = {
  id: string;
  displayCode: string;
  centerName: string;
  doctorName?: string | null;
  counsellorName?: string | null;
  contactPerson?: string | null;
  mobileNumber?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  status: CenterStatus;
  /** Admin only — Agents and Centers get a trimmed center list without it. */
  businessRule?: BusinessRule | null;
  createdAt?: string;
  updatedAt?: string;
};

/** The pricing / credit fields sent when saving a center. */
export type BusinessRuleInput = {
  creditLimit?: number;
  tcs?: number;
  costPerDonor?: number;
  costPerDonorDocument?: number;
  agreedPriceIncludesPolicy?: boolean;
};

export type CreateCenterInput = {
  centerName: string;
  password: string;
  doctorName?: string;
  counsellorName?: string;
  contactPerson?: string;
  mobileNumber?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  businessRule?: BusinessRuleInput;
};

/** Everything optional; the password is only sent when it is being changed. */
export type UpdateCenterInput = Partial<CreateCenterInput> & {
  status?: CenterStatus;
};