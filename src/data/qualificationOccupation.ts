// frontend/src/data/qualificationOccupation.ts

/**
 * Shared dropdown options for Qualification and Occupation.
 *
 * Used by BOTH the donor's own fields ("Donor Qualification" / "Donor
 * Occupation") and the spouse's fields ("Spouse Qualification" / "Spouse
 * Occupation") across all Add Donor forms (center / agent / admin), so keep
 * this in one place instead of duplicating the option lists per page.
 *
 * Kept as plain dropdowns (no free text) for the same reason the state/city
 * lists are dropdowns — consistent, typo-free data entry.
 */

export const QUALIFICATION_OPTIONS: string[] = [
  "Illiterate",
  "Below 5th",
  "5th Pass",
  "8th Pass",
  "10th Pass (SSC)",
  "12th Pass (HSC)",
  "Diploma",
  "Graduate",
  "Post Graduate",
  "Professional Degree (Engineering / Medical / Law)",
  "Doctorate (PhD)",
  "Other",
];

export const OCCUPATION_OPTIONS: string[] = [
  "Homemaker",
  "Student",
  "Unemployed",
  "Private Sector Employee",
  "Government Employee",
  "Self-Employed / Business",
  "Agriculture / Farmer",
  "Daily Wage Labourer",
  "Teacher / Educator",
  "Healthcare Professional",
  "IT Professional",
  "Retired",
  "Other",
];