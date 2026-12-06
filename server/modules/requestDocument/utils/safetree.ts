//server/modules/requestDocument/utils/safetree.ts
//
// Client for the SafeTree Policy Webhook API. Cashfree moves money from
// the CENTER to US; SafeTree creates the actual Health & Life insurance
// policy for the DONOR and hands back a payment link the DONOR pays the
// PREMIUM on, directly to the insurer.
//
// Call order: generateSafeTreeToken() -> createSafeTreePolicy() (once,
// right after our policy charge is confirmed paid) -> later, repeatedly
// on a cron job, getSafeTreePolicyStatus().
//
// IMPORTANT: the `token` HTTP header is ALWAYS the static SAFETREE_APP_TOKEN
// (the same value on every single call, including API 1). The short-lived
// token returned by API 1 only ever goes in the request BODY, as
// `request_token` — never in the header.

const SAFETREE_BASE_URL =
  process.env.SAFETREE_BASE_URL ||
  "https://app.demosafetree.in/ivfpolicywebhook";
const SAFETREE_APP_TOKEN = process.env.SAFETREE_APP_TOKEN!;

if (!SAFETREE_APP_TOKEN) {
  console.warn(
    "⚠️  SAFETREE_APP_TOKEN is not set. SafeTree policy endpoints will fail.",
  );
}

// ─── Types ──────────────────────────────────────────────────────────────

export interface SafeTreeTokenResponse {
  status_code: number;
  status_description: string;
  token: string | null;
  token_expiry_time?: string;
}

export interface SafeTreeProposerData {
  proposer_name: string;
  proposer_dob: string;
  proposer_email: string;
  proposer_mobile: string;
  proposer_nominee_name: string;
  proposer_nominee_rel: string;
  perm_add1: string;
  perm_add2?: string;
  perm_add_pin: string;
  perm_add_city: string;
  perm_add_state: string;
  prosper_nominee_dob: string; // sic — matches SafeTree's field name
  proposer_nominee_gender: string;
  centre_code: string;
}

export interface SafeTreeCreatePolicySuccess {
  status_code: 200;
  status_description: string;
  Insured_person_id: number;
  health_payment_link: string;
  life_payment_link: string;
}

export interface SafeTreeCreatePolicyError {
  status_code: number;
  status_description: string;
  insurer_error?: string;
}

export type SafeTreeCreatePolicyResponse =
  | SafeTreeCreatePolicySuccess
  | SafeTreeCreatePolicyError;

interface SafeTreePolicyDetail {
  status: string;
  policy_no: string | null;
  policy_start_date: string | null;
  policy_end_date: string | null;
  sum_insured: string | null;
  premium: string | null;
  policy_pdf_url: string | null;
}

export interface SafeTreeStatusSuccess {
  status_code: 200;
  status_description: string;
  insured_person_id: string;
  health_policy: SafeTreePolicyDetail;
  life_policy: SafeTreePolicyDetail;
}

export interface SafeTreeStatusError {
  status_code: number;
  status_description: string;
}

export type SafeTreeStatusResponse = SafeTreeStatusSuccess | SafeTreeStatusError;

// ─── Shared helper: safely parse a fetch Response as JSON ────────────────
//
// Reads the body as text first (so we can log/inspect it) and only then
// attempts JSON.parse. If SafeTree (or something in front of it — a proxy,
// a WAF, a gateway timeout page) ever returns HTML or plain text instead of
// JSON, this throws a clear, diagnosable error instead of a cryptic
// "Unexpected token <" deep inside a generic catch block.
async function parseSafeTreeResponse<T>(
  response: Response,
  callName: string,
): Promise<T> {
  const text = await response.text();

  console.log("================================");
  console.log(`SafeTree ${callName} Response`);
  console.log("Status:", response.status);
  console.log("Content-Type:", response.headers.get("content-type"));
  console.log("Body:", text.slice(0, 2000));
  console.log("================================");

  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(
      `SafeTree ${callName} returned a non-JSON response (HTTP ${response.status}, ` +
        `content-type: ${response.headers.get("content-type") || "unknown"}). ` +
        `This usually means the SAFETREE_BASE_URL is wrong, the endpoint is ` +
        `down, or a proxy/gateway is intercepting the request. First 200 chars: ` +
        `${text.slice(0, 200)}`,
    );
  }

  return data as T;
}

// ─── In-memory token cache ──────────────────────────────────────────────

let cachedToken: { token: string; expiresAt: number } | null = null;

function parseSafeTreeExpiry(expiry?: string): number {
  if (!expiry) return Date.now() + 5 * 60 * 1000;

  const match = expiry.match(
    /^(\d{2})-(\d{2})-(\d{4})\s+(\d{2}):(\d{2}):(\d{2})\s*(AM|PM)$/i,
  );
  if (!match) return Date.now() + 5 * 60 * 1000;

  const [, dd, mm, yyyy, hh, min, ss, meridiem] = match;
  let hour = parseInt(hh, 10) % 12;
  if (meridiem.toUpperCase() === "PM") hour += 12;

  const parsed = new Date(
    Number(yyyy),
    Number(mm) - 1,
    Number(dd),
    hour,
    Number(min),
    Number(ss),
  );

  return parsed.getTime() - 2 * 60 * 1000;
}

/**
 * API 1 — Token Generation.
 * Header `token` = the static SAFETREE_APP_TOKEN.
 */
export async function generateSafeTreeToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now()) {
    return cachedToken.token;
  }

  const response = await fetch(`${SAFETREE_BASE_URL}/generate_ivf_token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      token: SAFETREE_APP_TOKEN,
    },
    body: JSON.stringify({ TOKEN_TYPE: "PASSCODE" }),
  });

  const data = await parseSafeTreeResponse<SafeTreeTokenResponse>(
    response,
    "generate_ivf_token",
  );

  if (!response.ok || !data.token) {
    throw new Error(
      `SafeTree token generation failed: ${data.status_description || response.status}`,
    );
  }

  cachedToken = {
    token: data.token,
    expiresAt: parseSafeTreeExpiry(data.token_expiry_time),
  };

  return data.token;
}

/**
 * API 2 — Generate Policy Proposal.
 * Header `token` = the static SAFETREE_APP_TOKEN (NOT the accessToken).
 * Body `request_token` = the accessToken returned by API 1.
 */
export async function createSafeTreePolicy(
  accessToken: string,
  data: SafeTreeProposerData,
): Promise<SafeTreeCreatePolicyResponse> {
  const response = await fetch(`${SAFETREE_BASE_URL}/create_ivf_policy`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      token: SAFETREE_APP_TOKEN,
    },
    body: JSON.stringify({
      request_token: accessToken,
      data,
    }),
  });

  return parseSafeTreeResponse<SafeTreeCreatePolicyResponse>(
    response,
    "create_ivf_policy",
  );
}

/**
 * API 3 — Customer Policy Status.
 * Header `token` = the static SAFETREE_APP_TOKEN.
 */
export async function getSafeTreePolicyStatus(
  accessToken: string,
  insuredPersonId: string,
): Promise<SafeTreeStatusResponse> {
  const response = await fetch(`${SAFETREE_BASE_URL}/get_policy_info`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      token: SAFETREE_APP_TOKEN,
    },
    body: JSON.stringify({
      request_token: accessToken,
      insured_person_id: insuredPersonId,
    }),
  });

  return parseSafeTreeResponse<SafeTreeStatusResponse>(
    response,
    "get_policy_info",
  );
}

export function isSafeTreeCreateSuccess(
  res: SafeTreeCreatePolicyResponse,
): res is SafeTreeCreatePolicySuccess {
  return res.status_code === 200;
}

export function isSafeTreeStatusSuccess(
  res: SafeTreeStatusResponse,
): res is SafeTreeStatusSuccess {
  return res.status_code === 200 && "health_policy" in res;
}