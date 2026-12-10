// src/lib/centerForm.ts
//
// Everything the Add / Edit Center form needs besides the UI: its values,
// validation rules, input cleaning, and the mapping between the form and the
// API. Both modes (create and edit) use the same rules.
import type {
  BusinessRuleInput,
  Center,
  CreateCenterInput,
  UpdateCenterInput,
} from "@/types/center";

export type CenterFormMode = "create" | "edit";

/** All fields of both steps live in one form. Numbers are kept as strings. */
export type CenterFormValues = {
  // Step 1 — Center Details
  centerName: string;
  password: string;
  doctorName: string;
  counsellorName: string;
  contactPerson: string;
  mobileNumber: string;
  email: string;
  state: string;
  city: string;
  address: string;

  // Step 2 — Business Rules
  creditLimit: string;
  tcs: string;
  costPerDonor: string;
  costPerDonorDocument: string;
  agreedPriceIncludesPolicy: boolean;
};

export const DEFAULT_CENTER_FORM_VALUES: CenterFormValues = {
  centerName: "",
  password: "",
  doctorName: "",
  counsellorName: "",
  contactPerson: "",
  mobileNumber: "",
  email: "",
  state: "",
  city: "",
  address: "",

  creditLimit: "",
  tcs: "",
  costPerDonor: "",
  costPerDonorDocument: "",
  agreedPriceIncludesPolicy: false,
};

export const CENTER_STEP_TITLES = ["Center Details", "Business Rules"] as const;

/** Fields checked before moving from step 1 to step 2. */
export const STEP1_VALIDATED_FIELDS: (keyof CenterFormValues)[] = [
  "centerName",
  "password",
  "doctorName",
  "counsellorName",
  "contactPerson",
  "mobileNumber",
  "email",
];

// ── Validation ──────────────────────────────────────────────────────────────

// Person names: letters and spaces only.
const NAME_PATTERN = /^[A-Za-z\s]+$/;
const NAME_ERROR = "Name can only contain letters and spaces";

// Indian mobile numbers: 10 digits, first digit 6-9.
const MOBILE_PATTERN = /^[6-9]\d{9}$/;
const MOBILE_ERROR = "Enter a valid 10-digit Indian mobile number";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// >= 6 characters with 1 uppercase, 1 lowercase, 1 number and 1 special character.
const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/;
export const PASSWORD_RULE_MESSAGE =
  "Min 6 characters, with 1 uppercase, 1 lowercase, 1 number & 1 special character";

const NUMBER_ERROR = "Must be a valid number";

/**
 * `validate` functions for react-hook-form: true = valid, string = error.
 *
 * `initial` are the values the form started with. When editing, a value that
 * the admin did NOT change is always accepted — older centers may hold data
 * (e.g. "Dr. Rao") that the stricter rules below would otherwise reject,
 * which would block saving any unrelated change.
 */
export function createCenterFormRules(
  mode: CenterFormMode,
  initial: CenterFormValues,
) {
  const unchanged = (field: keyof CenterFormValues, value: string) =>
    value !== "" && value === initial[field];

  const personName = (field: keyof CenterFormValues) => (value: string) =>
    !value || unchanged(field, value) || NAME_PATTERN.test(value) || NAME_ERROR;

  const number = (value: string) =>
    !value || !isNaN(Number(value)) || NUMBER_ERROR;

  return {
    centerName: (value: string) => {
      if (!value.trim()) return "Center name is required";
      if (unchanged("centerName", value)) return true;
      // Letters, spaces and symbols are fine; digits are not.
      return !/\d/.test(value) || "Center name cannot contain numbers";
    },

    // Required when adding; when editing, blank means "keep the current one".
    password: (value: string) => {
      if (!value) return mode === "create" ? "Password is required" : true;
      return PASSWORD_PATTERN.test(value) || PASSWORD_RULE_MESSAGE;
    },

    doctorName: personName("doctorName"),
    counsellorName: personName("counsellorName"),
    contactPerson: personName("contactPerson"),

    mobileNumber: (value: string) =>
      !value ||
      unchanged("mobileNumber", value) ||
      MOBILE_PATTERN.test(value) ||
      MOBILE_ERROR,

    email: (value: string) =>
      !value || EMAIL_PATTERN.test(value) || "Enter a valid email address",

    creditLimit: number,
    costPerDonor: number,
    costPerDonorDocument: number,

    tcs: (value: string) => {
      if (!value) return true;
      if (isNaN(Number(value))) return NUMBER_ERROR;
      if (Number(value) < 0) return "TCS % cannot be negative";
      if (Number(value) > 100) return "TCS % cannot exceed 100";
      return true;
    },
  };
}

// ── Input cleaning (used as the user types) ─────────────────────────────────

/** Digits only, at most 10. */
export function cleanMobileInput(value: string): string {
  return value.replace(/\D/g, "").slice(0, 10);
}

/** Digits and a decimal point only. */
export function cleanDecimalInput(value: string): string {
  return value.replace(/[^0-9.]/g, "");
}

// ── Form <-> API ────────────────────────────────────────────────────────────

function toNumberOrUndefined(value: string): number | undefined {
  return value ? Number(value) : undefined;
}

function toBusinessRuleInput(values: CenterFormValues): BusinessRuleInput {
  return {
    creditLimit: toNumberOrUndefined(values.creditLimit),
    tcs: toNumberOrUndefined(values.tcs),
    costPerDonor: toNumberOrUndefined(values.costPerDonor),
    costPerDonorDocument: toNumberOrUndefined(values.costPerDonorDocument),
    // Only meaningful when an Agreed Price was actually entered.
    agreedPriceIncludesPolicy: values.costPerDonor
      ? values.agreedPriceIncludesPolicy
      : undefined,
  };
}

/** The fields both create and update send. Blank optional fields are left out. */
function toCommonInput(values: CenterFormValues) {
  return {
    centerName: values.centerName,
    doctorName: values.doctorName || undefined,
    counsellorName: values.counsellorName || undefined,
    contactPerson: values.contactPerson || undefined,
    mobileNumber: values.mobileNumber || undefined,
    email: values.email || undefined,
    state: values.state || undefined,
    city: values.city || undefined,
    address: values.address || undefined,
    businessRule: toBusinessRuleInput(values),
  };
}

export function toCreateCenterInput(values: CenterFormValues): CreateCenterInput {
  return { ...toCommonInput(values), password: values.password };
}

/** The password is only sent when a new one was typed. */
export function toUpdateCenterInput(values: CenterFormValues): UpdateCenterInput {
  return {
    ...toCommonInput(values),
    ...(values.password ? { password: values.password } : {}),
  };
}

/** An existing center -> form values (used when editing). */
export function centerToFormValues(center: Center): CenterFormValues {
  const rule = center.businessRule;
  const text = (value: number | null | undefined) =>
    value !== null && value !== undefined ? String(value) : "";

  return {
    centerName: center.centerName ?? "",
    password: "",
    doctorName: center.doctorName ?? "",
    counsellorName: center.counsellorName ?? "",
    contactPerson: center.contactPerson ?? "",
    mobileNumber: center.mobileNumber ?? "",
    email: center.email ?? "",
    state: center.state ?? "",
    city: center.city ?? "",
    address: center.address ?? "",

    creditLimit: text(rule?.creditLimit),
    tcs: text(rule?.tcs),
    costPerDonor: text(rule?.costPerDonor),
    costPerDonorDocument: text(rule?.costPerDonorDocument),
    agreedPriceIncludesPolicy: rule?.agreedPriceIncludesPolicy ?? false,
  };
}