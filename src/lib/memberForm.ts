// src/lib/memberForm.ts
//
// Everything the Add Member / Add Sub-Agent form needs besides the UI: its
// values, validation rules (they mirror the backend validators), and the
// mapping from the form to the API.
import type {
  CreateMemberInput,
  InHouseMemberRole,
} from "@/types/inhouseMember";

export type MemberFormValues = {
  role: InHouseMemberRole | "";
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  state: string;
  city: string;
  password: string;
  confirmPassword: string;
  commissionPerDonor: string;
};

export const DEFAULT_MEMBER_FORM_VALUES: MemberFormValues = {
  role: "",
  name: "",
  email: "",
  phoneNumber: "",
  address: "",
  state: "",
  city: "",
  password: "",
  confirmPassword: "",
  commissionPerDonor: "",
};

/** The values are the backend's role names. */
export const MEMBER_ROLE_OPTIONS: {
  value: InHouseMemberRole;
  label: string;
}[] = [
  { value: "AGENT", label: "Agent" },
  { value: "SUB_AGENT", label: "Sub-Agent" },
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\d{10}$/;
// >= 6 characters with 1 uppercase, 1 lowercase, 1 number and 1 special character.
const PASSWORD_PATTERN =
  /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/;

export const PASSWORD_RULE_MESSAGE =
  "Min 6 characters, with 1 uppercase, 1 lowercase, 1 number & 1 special character";

export const CONTACT_REQUIRED_MESSAGE = "Provide an email or phone number";
export const CONTACT_EXISTS_MESSAGE =
  "An account with this email or phone already exists";

/** `validate` functions for react-hook-form: true = valid, string = error. */
export const memberFormRules = {
  role: (value: string) => !!value || "Role is required",

  name: (value: string) => !!value.trim() || "Name is required",

  email: (value: string) =>
    !value || EMAIL_PATTERN.test(value) || "Enter a valid email address",

  phoneNumber: (value: string) =>
    !value || PHONE_PATTERN.test(value) || "Enter a valid 10-digit mobile number",

  address: (value: string) =>
    value.trim().length >= 5 || "Address must be at least 5 characters",

  password: (value: string) => {
    if (!value) return "Password is required";
    return PASSWORD_PATTERN.test(value) || PASSWORD_RULE_MESSAGE;
  },

  /** Must match what was typed in the password field. */
  confirmPassword: (value: string, password: string) => {
    if (!value) return "Please confirm the password";
    return value === password || "Passwords do not match";
  },

  commissionPerDonor: (value: string) => {
    if (value === "") return true; // optional
    const amount = Number(value);
    if (Number.isNaN(amount)) return "Enter a valid amount";
    return amount >= 0 || "Commission must be 0 or greater";
  },
};

/** A member needs at least one way to be contacted. */
export function hasContact(values: MemberFormValues): boolean {
  return Boolean(values.email.trim() || values.phoneNumber.trim());
}

/**
 * Form values -> API payload.
 * `role` is left out when an Agent adds a Sub-Agent (the server always makes
 * that a SUB_AGENT). The commission only applies to Sub-Agents.
 */
export function toCreateMemberInput(
  values: MemberFormValues,
  options: { includeRole: boolean },
): CreateMemberInput {
  const role = options.includeRole ? values.role || undefined : "SUB_AGENT";

  return {
    role: options.includeRole ? (role as CreateMemberInput["role"]) : undefined,
    name: values.name,
    email: values.email || undefined,
    phoneNumber: values.phoneNumber || undefined,
    address: values.address,
    state: values.state,
    city: values.city,
    password: values.password,
    commissionPerDonor:
      role === "SUB_AGENT" && values.commissionPerDonor !== ""
        ? Number(values.commissionPerDonor)
        : undefined,
  };
}