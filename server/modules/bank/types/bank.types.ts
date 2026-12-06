// server/modules/bank/types/bank.types.ts

export interface CreateBankInput {
  name: string;
  email?: string;
  phoneNumber?: string;
  address: string;
  state: string;
  city: string;
}

export type UpdateBankInput = Partial<CreateBankInput> & {
  isActive?: boolean;
};

// Shape returned to clients. Banks never have a password / login.
export interface BankSummary {
  id: string;
  displayCode: string;
  name: string;
  email: string | null;
  phoneNumber: string | null;
  address: string | null;
  state: string | null;
  city: string | null;
  signatureUrl: string | null;
  stampUrl: string | null;
  role: "BANK";
  isActive: boolean;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}