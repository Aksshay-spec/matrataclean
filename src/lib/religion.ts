// src/lib/religion.ts

// Donor.religion remains a plain string in the database.
// These helpers simply provide a fixed list of commonly used
// religions in India for the UI dropdown.

export const RELIGION_OPTIONS = [
  "Hindu",
  "Muslim",
  "Christian",
  "Sikh",
  "Buddhist",
  "Jain",
  "Other",
] as const;

export type Religion = (typeof RELIGION_OPTIONS)[number];

export function isValidReligion(
  value?: string | null,
): value is Religion {
  return !!value && RELIGION_OPTIONS.includes(value as Religion);
}

export function normalizeReligion(
  value?: string | null,
): string {
  return isValidReligion(value) ? value : "";
}