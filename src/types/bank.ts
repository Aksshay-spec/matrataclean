// src/types/bank.ts

/** A Sub-Admin / Bank. Banks are records only — they never log in. */
export type Bank = {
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
  createdAt: string;
  updatedAt: string;
};

/** Fields sent when adding / editing a bank. */
export type BankInput = {
  name: string;
  email?: string;
  phoneNumber?: string;
  address: string;
  state: string;
  city: string;
};

/** Optional images sent with the bank form. */
export type BankFiles = {
  signature?: File | null;
  stamp?: File | null;
};

/** Donor counts shown on the dashboard for one bank (or Matrata). */
export type DashboardStats = {
  total: number;
  pending: number;
  approved: number;
  assigned: number;
};

/** A donor and the bank it currently belongs to. */
export type DonorAssignment = {
  id: string;
  displayCode: string;
  fullName: string;
  status: string;
  mobileNumber: string | null;
  city: string | null;
  state: string | null;
  /** null = belongs to Matrata */
  bankId: string | null;
};