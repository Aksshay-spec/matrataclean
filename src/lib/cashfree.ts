// frontend/src/lib/cashfree.ts
import { load, type Cashfree } from "@cashfreepayments/cashfree-js";

let cashfreePromise: Promise<Cashfree> | undefined;

/** The Cashfree SDK is loaded once and cached for the lifetime of the app. */
export function getCashfree(): Promise<Cashfree> {
  if (!cashfreePromise) {
    cashfreePromise = load({
      mode:
        import.meta.env.VITE_CASHFREE_ENV === "production"
          ? "production"
          : "sandbox",
    });
  }
  return cashfreePromise;
}