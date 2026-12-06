// server/modules/creditLimit/types/creditLimit.types.ts

export interface CreditLimitStatus {
  // Configured limit from BusinessRule.creditLimit. `null` means no
  // limit has been configured for the center, i.e. unlimited.
  creditLimit: number | null;

  // Count of the center's DocumentRequest rows currently sitting in
  // PENDING status (platform charge not yet paid).
  pendingCount: number;

  // True once pendingCount has reached (or exceeded) creditLimit.
  limitReached: boolean;

  // Ready-to-display, professional message when limitReached is true.
  // `null` when the center is within its limit.
  message: string | null;

  // NEW — creditLimit minus pendingCount, floored at 0. `null` when
  // creditLimit itself is unconfigured (unlimited). Powers the
  // "Available Credit Limit" figure on DocumentPlatformChargeGate.tsx.
  availableCreditLimit: number | null;

  // NEW — mirrors BusinessRule.agreedPriceIncludesPolicy for this
  // center. Powers the "Policy charge is included / not included"
  // messaging on DocumentPlatformChargeGate.tsx and the Policy Charge
  // column logic on the center's Donor Requests tab.
  agreedPriceIncludesPolicy: boolean;
}