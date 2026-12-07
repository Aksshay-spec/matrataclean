// src/lib/apiError.ts
import axios from "axios";

/**
 * Turns anything thrown by an API call into a message that is safe to show
 * in a toast: the backend's `message` if there is one, otherwise the error's
 * own message, otherwise the fallback you pass in.
 *
 *   toast.error(getApiErrorMessage(err, "Login failed"));
 */
export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    const message = error.response?.data?.message;
    if (typeof message === "string" && message) return message;
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}