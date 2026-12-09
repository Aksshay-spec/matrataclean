// src/lib/format.ts
//
// Small display helpers for detail panels and tables.

/** "—" for empty values, Yes / No for booleans, otherwise the value as text. */
export function displayValue(
  value: string | number | boolean | null | undefined,
): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

/** "05 Jan 2025, 10:30 am" (or just the date). "—" if missing / invalid. */
export function formatDateTime(
  value?: string | null,
  options: { withTime?: boolean } = {},
): string {
  const { withTime = true } = options;
  if (!value) return "—";

  const date = new Date(value);
  if (isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

/** "₹1,250.00"-style amount shown as ₹1250.00. "—" if there is no amount. */
export function formatRupees(amount: number | null | undefined): string {
  return amount === null || amount === undefined
    ? "—"
    : `₹${amount.toFixed(2)}`;
}

/** "Hubballi, Karnataka" — leaves out whichever part is missing. */
export function formatLocation(
  city: string | null | undefined,
  state: string | null | undefined,
): string {
  return [city, state].filter(Boolean).join(", ") || "—";
}