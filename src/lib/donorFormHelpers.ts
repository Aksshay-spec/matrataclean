// src/lib/donorFormHelpers.ts
//
// NEW — small helpers shared by the three "add donor" pages:
//   • src/pages/DonorCreate.tsx            (admin)
//   • src/pages/center/CenterAddDonor.tsx  (center)
//   • src/pages/agent/AgentDonorCreate.tsx (agent)
//
// Keeping them here means the nominee auto-fill rules, the child-count
// sanitising and the image/PDF detection behave identically everywhere.

// ── Nominee ───────────────────────────────────────────────────────────────────
// These mirror the inputs on the admin "Pay Policy Charge" page
// (/admin/policy-payments/:id/pay) so the two forms always speak the same
// language: Nominee Name, Relation to Donor, Nominee Date of Birth,
// Nominee Gender, Permanent Address PIN Code.

export const NOMINEE_GENDER_OPTIONS = ["Male", "Female", "Other"] as const;
export type NomineeGender = (typeof NOMINEE_GENDER_OPTIONS)[number];

// What "Mark spouse as nominee" fills in besides the spouse's name. Donors
// on this platform are women, so the spouse is the donor's husband.
export const SPOUSE_NOMINEE_RELATION = "Husband";
export const SPOUSE_NOMINEE_GENDER: NomineeGender = "Male";

// When "Mark spouse as nominee" is ticked, ALL five nominee fields are
// mandatory (on the add-donor pages, the edit page and on the server).
export const NOMINEE_REQUIRED_MSG = "Required when spouse is marked as nominee";

// Every nominee input on the form, used to clear stale validation errors when
// the checkbox is toggled.
export const NOMINEE_FIELD_NAMES = [
  "nomineeName",
  "nomineeRelation",
  "nomineeDob",
  "nomineeGender",
  "nomineePinCode",
] as const;

export const PIN_CODE_LEN = 6;
export const PIN_CODE_REGEX = /^\d{6}$/;
export const PIN_CODE_ERROR = "PIN code must be exactly 6 digits";

/**
 * Pulls a 6-digit Indian PIN code out of a free-text address
 * ("House 4, MG Road, Mysuru 570001"). If there are several 6-digit
 * numbers the LAST one wins, since the PIN is conventionally written at
 * the end. Returns "" when none is found.
 */
export function extractPinCode(address?: string | null): string {
  if (!address) return "";
  const matches = address.match(/\b[1-9]\d{5}\b/g);
  return matches ? matches[matches.length - 1] : "";
}

// ── Children counts ──────────────────────────────────────────────────────────

/**
 * Cleans a "number of boys / girls" input: digits only, max 2 digits,
 * no leading zeros, empty -> "0".
 */
export function sanitizeChildCount(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 2);
  if (digits === "") return "0";
  return String(parseInt(digits, 10));
}

export function toCount(value: string | undefined | null): number {
  const n = parseInt(value ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

// ── Health-report documents: image OR PDF ────────────────────────────────────

export const DOCUMENT_ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

// Extensions are listed alongside MIME types so the OS file picker also
// offers files whose MIME type it can't work out.
export const DOCUMENT_ACCEPT_ATTR = [
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".pdf",
  ...DOCUMENT_ACCEPTED_TYPES,
].join(",");

const EXTENSION_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

/**
 * Browsers/OSes sometimes leave `file.type` empty (or use a generic /
 * non-standard value) even for valid JPEG/PNG/PDF files. Work the real MIME
 * type out from the extension in that case, so a legitimate document isn't
 * rejected — here or by the server's MIME check.
 */
function resolveMimeType(file: File): string {
  const type = (file.type || "").toLowerCase();
  if (type === "image/jpg" || type === "image/pjpeg") return "image/jpeg";
  if (type && type !== "application/octet-stream") return type;

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXTENSION_TO_MIME[ext] ?? type;
}

/**
 * Returns a File whose `.type` is reliably set. If nothing needs fixing the
 * original File is returned untouched.
 */
export function normalizeDocumentFile(file: File): File {
  const mime = resolveMimeType(file);
  if (mime && mime !== file.type) {
    return new File([file], file.name, {
      type: mime,
      lastModified: file.lastModified,
    });
  }
  return file;
}

export function isSupportedDocument(file: File): boolean {
  return DOCUMENT_ACCEPTED_TYPES.includes(file.type);
}