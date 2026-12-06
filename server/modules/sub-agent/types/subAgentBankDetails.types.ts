// server/modules/sub-agent/types/subAgentBankDetails.types.ts

export interface SubAgentBankDetailsInput {
  accountHolderName?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  branchName?: string;
  upiId?: string;
}

export interface SubAgentBankDetailsSummary {
  id: string;
  accountHolderName: string | null;
  bankName: string | null;
  accountNumber: string | null;
  ifscCode: string | null;
  branchName: string | null;
  upiId: string | null;
  isSelected: boolean;
  createdAt: Date;
  updatedAt: Date;
}