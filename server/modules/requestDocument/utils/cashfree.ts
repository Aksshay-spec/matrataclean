//server/modules/requestDocument/utils/cashfree.ts
import { randomUUID } from "crypto";
import crypto from "crypto";

const CASHFREE_APP_ID = process.env.CASHFREE_APP_ID!;
const CASHFREE_SECRET = process.env.CASHFREE_SECRET!;
const CASHFREE_ENV = (process.env.CASHFREE_ENV || "TEST").toUpperCase(); // TEST | PROD
const CASHFREE_API_VERSION = "2023-08-01";

const BASE_URL =
  CASHFREE_ENV === "PROD"
    ? "https://api.cashfree.com/pg"
    : "https://sandbox.cashfree.com/pg";

if (!CASHFREE_APP_ID || !CASHFREE_SECRET) {
  // Don't throw at import time — lets the rest of the app boot even if
  // payments aren't configured yet in a given environment.
  console.warn(
    "⚠️  CASHFREE_APP_ID / CASHFREE_SECRET are not set. Payment endpoints will fail.",
  );
}

interface CustomerDetails {
  customerId: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone: string;
}

interface CreateOrderInput {
  orderAmount: number;
  orderCurrency?: string;
  customer: CustomerDetails;
  orderNote?: string;
  returnUrl?: string;
}

export interface CashfreeOrderResponse {
  cf_order_id: string;
  order_id: string;
  payment_session_id: string;
  order_status: string;
}

export interface CashfreeOrderStatusResponse {
  order_id: string;
  order_status: "ACTIVE" | "PAID" | "EXPIRED" | "TERMINATED" | string;
  order_amount: number;
}

function cashfreeHeaders() {
  return {
    "Content-Type": "application/json",
    "x-api-version": CASHFREE_API_VERSION,
    "x-client-id": CASHFREE_APP_ID,
    "x-client-secret": CASHFREE_SECRET,
  };
}

/**
 * Creates a Cashfree order and returns the payment_session_id the frontend
 * needs to launch Cashfree Checkout (drop-in JS SDK).
 */
export async function createCashfreeOrder(
  input: CreateOrderInput,
): Promise<CashfreeOrderResponse> {
  const orderId = `doc_${randomUUID()}`;

  const response = await fetch(`${BASE_URL}/orders`, {
    method: "POST",
    headers: cashfreeHeaders(),
    body: JSON.stringify({
      order_id: orderId,
      order_amount: input.orderAmount,
      order_currency: input.orderCurrency ?? "INR",
      order_note: input.orderNote,
      customer_details: {
        customer_id: input.customer.customerId,
        customer_name: input.customer.customerName,
        customer_email: input.customer.customerEmail,
        customer_phone: input.customer.customerPhone,
      },
      order_meta: {
        return_url: input.returnUrl,
      },
    }),
  });

  const text = await response.text();

  console.log("================================");
  console.log("Cashfree Create Order Response");
  console.log("Status:", response.status);
  console.log("Body:", text);
  console.log("================================");

  let data: any;

  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      `Cashfree returned non-JSON response. Status: ${response.status}. Body: ${text}`,
    );
  }

  if (!response.ok) {
    throw new Error(data?.message || "Failed to create Cashfree order.");
  }

  return data as CashfreeOrderResponse;
}

/**
 * Source of truth for "was this actually paid?" — always call this
 * server-side before marking a charge as paid. Never trust the frontend's
 * word alone that a Cashfree checkout succeeded.
 */
export async function getCashfreeOrderStatus(
  cfOrderId: string,
): Promise<CashfreeOrderStatusResponse> {
  const response = await fetch(`${BASE_URL}/orders/${cfOrderId}`, {
    method: "GET",
    headers: cashfreeHeaders(),
  });

  interface CashfreeErrorResponse {
    message?: string;
  }

  const data = (await response.json()) as CashfreeOrderStatusResponse &
    CashfreeErrorResponse;

  if (!response.ok) {
    throw new Error(data.message || "Failed to fetch Cashfree order status.");
  }

  return data as CashfreeOrderStatusResponse;
}

/**
 * Verifies the signature Cashfree attaches to webhook payloads.
 * Per Cashfree docs: HMAC-SHA256 of (timestamp + rawBody), keyed with the
 * client secret, base64-encoded, compared against the
 * `x-webhook-signature` header.
 */
export function verifyCashfreeWebhookSignature(
  rawBody: string,
  timestamp: string,
  signature: string,
): boolean {
  const expected = crypto
    .createHmac("sha256", CASHFREE_SECRET)
    .update(timestamp + rawBody)
    .digest("base64");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected),
      Buffer.from(signature),
    );
  } catch {
    // Length mismatch etc. — definitely not a valid signature.
    return false;
  }
}
