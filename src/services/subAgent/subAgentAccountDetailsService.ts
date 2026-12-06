// frontend/src/services/subAgent/subAgentAccountDetailsService.ts
import { api } from "@/lib/api";

export type BankAccount = {
  id: string;
  accountHolderName: string | null;
  bankName: string | null;
  accountNumber: string | null;
  ifscCode: string | null;
  branchName: string | null;
  upiId: string | null;
  isSelected: boolean;
  createdAt: string;
  updatedAt: string;
};

export type BankDetailsInput = {
  accountHolderName?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  branchName?: string;
  upiId?: string;
};

async function listBankDetails(): Promise<BankAccount[]> {
  try {
    const response = await api.get("/sub-agent-account/bank-details");
    return response.data?.data ?? [];
  } catch (error) {
    console.error("Failed to load bank accounts:", error);
    return [];
  }
}

async function addBankDetails(payload: BankDetailsInput): Promise<{
  success: boolean;
  data?: BankAccount;
  message?: string;
  errors?: Array<{ path: (string | number)[]; message: string }>;
}> {
  try {
    const response = await api.post("/sub-agent-account/bank-details", payload);
    return { success: true, data: response.data?.data };
  } catch (error: any) {
    const res = error?.response?.data;
    return {
      success: false,
      message: res?.message ?? "Failed to add account.",
      errors: res?.errors,
    };
  }
}

async function selectBankDetails(accountId: string): Promise<{
  success: boolean;
  data?: BankAccount;
  message?: string;
}> {
  try {
    const response = await api.patch(
      `/sub-agent-account/bank-details/${accountId}/select`,
    );
    return { success: true, data: response.data?.data };
  } catch (error: any) {
    const res = error?.response?.data;
    return { success: false, message: res?.message ?? "Failed to select account." };
  }
}

export const subAgentAccountDetailsService = {
  listBankDetails,
  addBankDetails,
  selectBankDetails,
};