// frontend/src/types/cashfree.d.ts
declare module "@cashfreepayments/cashfree-js" {
  export interface Cashfree {
    checkout(options: {
      paymentSessionId: string;
      redirectTarget?: "_self" | "_blank" | "_top" | HTMLElement;
    }): Promise<{ error?: unknown; redirect?: boolean }>;
  }
  export function load(options: {
    mode: "sandbox" | "production";
  }): Promise<Cashfree>;
}
