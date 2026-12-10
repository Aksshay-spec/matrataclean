// server/modules/center/types/center.types.ts
import type { BusinessRule, Center } from "@prisma/client";
import type { CENTER_STATUSES } from "../constants/center.constants";

export type CenterStatus = (typeof CENTER_STATUSES)[number];

export interface BusinessRuleInput {
  creditLimit?: number;
  tcs?: number;
  costPerDonor?: number;
  costPerDonorDocument?: number;
  agreedPriceIncludesPolicy?: boolean;
}

export interface CreateCenterInput {
  centerName: string;
  password?: string;
  doctorName?: string;
  counsellorName?: string;
  contactPerson?: string;
  mobileNumber?: string;
  email?: string;
  address?: string;
  city?: string;
  state?: string;
  businessRule?: BusinessRuleInput;
}

export type UpdateCenterInput = Partial<CreateCenterInput> & {
  status?: CenterStatus;
};

/** A center with its pricing / credit rules — what the ADMIN sees. */
export type CenterWithBusinessRule = Center & {
  businessRule: BusinessRule | null;
};

/**
 * A center as other roles (Agent, Center) see it: just enough to pick a
 * center in the donor forms and autofill the clinic details. No pricing,
 * credit limit, or contact details.
 */
export type CenterDirectoryEntry = Pick<
  Center,
  | "id"
  | "displayCode"
  | "centerName"
  | "doctorName"
  | "counsellorName"
  | "address"
  | "city"
  | "state"
  | "status"
>;