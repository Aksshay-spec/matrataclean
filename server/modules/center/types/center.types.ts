export interface BusinessRuleInput {
  creditLimit?: number;
  tcs?: number;
  costPerDonor?: number;
  costPerDonorDocument?: number;
  // NEW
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
  status?: "PENDING" | "ACTIVE" | "INACTIVE" | "SUSPENDED";
};