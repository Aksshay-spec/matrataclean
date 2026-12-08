// src/lib/bankForm.ts
//
// Everything the Add / Edit Bank form needs besides the UI: its values,
// validation rules (they mirror the backend validators), and the mapping
// between the form and the API.
import type { Bank, BankInput } from "@/types/bank";

export type BankFormValues = {
  name: string;
  email: string;
  phoneNumber: string;
  address: string;
  state: string;
  city: string;
};

export const DEFAULT_BANK_FORM_VALUES: BankFormValues = {
  name: "",
  email: "",
  phoneNumber: "",
  address: "",
  state: "",
  city: "",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\d{10}$/;

/** `validate` functions for react-hook-form: true = valid, string = error. */
export const bankFormRules = {
  name: (value: string) =>
    value.trim().length >= 2 || "Name must be at least 2 characters",

  email: (value: string) =>
    !value || EMAIL_PATTERN.test(value) || "Enter a valid email address",

  phoneNumber: (value: string) =>
    !value || PHONE_PATTERN.test(value) || "Enter a valid 10-digit mobile number",

  address: (value: string) =>
    value.trim().length >= 5 || "Address must be at least 5 characters",

  state: (value: string) => !!value || "State is required",

  city: (value: string) => !!value || "City is required",
};

export const CONTACT_REQUIRED_MESSAGE = "Provide an email or phone number";
export const CONTACT_EXISTS_MESSAGE =
  "An account with this email or phone already exists";

/** A bank needs at least one way to be contacted. */
export function hasContact(values: BankFormValues): boolean {
  return Boolean(values.email.trim() || values.phoneNumber.trim());
}

/** Form values -> API payload (trimmed; blank optional fields left out). */
export function toBankInput(values: BankFormValues): BankInput {
  return {
    name: values.name.trim(),
    email: values.email.trim() || undefined,
    phoneNumber: values.phoneNumber.trim() || undefined,
    address: values.address.trim(),
    state: values.state,
    city: values.city,
  };
}

/** An existing bank -> form values (used when editing). */
export function bankToFormValues(bank: Bank): BankFormValues {
  return {
    name: bank.name,
    email: bank.email ?? "",
    phoneNumber: bank.phoneNumber ?? "",
    address: bank.address ?? "",
    state: bank.state ?? "",
    city: bank.city ?? "",
  };
}