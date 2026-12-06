// src/lib/height.ts
// Donor.height in the DB stays a free-text string like `5'6"` — we never
// change the schema or the API payload shape. These helpers just convert
// between that string and a {feet, inches} pair so the UI can show two
// number-only dropdowns instead of a free-text box.

export const MIN_HEIGHT_FEET = 3; // realistic minimum adult height
export const MAX_HEIGHT_FEET = 8; // realistic maximum adult height

export function feetInchesToHeightString(
  feet: number | null,
  inches: number | null,
): string {
  if (feet == null || isNaN(feet)) return "";
  const safeInches = inches == null || isNaN(inches) ? 0 : inches;
  return `${feet}'${safeInches}"`;
}

export function heightStringToFeetInches(
  value?: string | null,
): { feet: number | null; inches: number | null } {
  if (!value) return { feet: null, inches: null };
  // Matches "5'6"", "5' 6"", "5 ft 6 in", "5'", etc.
  const match = value.match(
    /(\d+)\s*'?\s*(?:feet|ft)?\s*(?:(\d+)\s*"?\s*(?:inches|in)?)?/i,
  );
  if (!match || !match[1]) return { feet: null, inches: null };
  const feet = parseInt(match[1], 10);
  const inches = match[2] ? parseInt(match[2], 10) : 0;
  return { feet, inches };
}