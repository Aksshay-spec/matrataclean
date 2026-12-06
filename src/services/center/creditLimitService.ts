// frontend/src/services/center/creditLimitService.ts
import { api } from "@/lib/api";

export type CreditLimitStatus = {
  creditLimit: number | null;
  pendingCount: number;
  limitReached: boolean;
  message: string | null;
  // FIXED — creditLimit minus the number of requests that actually
  // *used* a credit slot and are still unresolved (not minus every
  // pending request in general). `null` when creditLimit itself is
  // unconfigured (unlimited).
  availableCreditLimit: number | null;
  // NEW — mirrors this center's BusinessRule.agreedPriceIncludesPolicy.
  agreedPriceIncludesPolicy: boolean;
};

export const creditLimitService = {
  async getStatus(): Promise<CreditLimitStatus> {
    const response = await api.get("/credit-limit/status");
    return response.data.data as CreditLimitStatus;
  },
};