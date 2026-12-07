// src/lib/authValidation.ts
//
// Form checks shared by the Login, Forgot-password and Reset-password pages.
// Each function returns an error message, or undefined when the value is fine.
// The rules mirror the backend validators (server/modules/auth/validators).

export const MIN_PASSWORD_LENGTH = 6;

const EMAIL_PATTERN = /^\S+@\S+\.\S+$/;

export function validateEmail(email: string): string | undefined {
  if (!email) return "Email is required";
  if (!EMAIL_PATTERN.test(email)) return "Enter a valid email";
  return undefined;
}

export function validatePassword(password: string): string | undefined {
  if (!password) return "Password is required";
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Minimum ${MIN_PASSWORD_LENGTH} characters`;
  }
  return undefined;
}