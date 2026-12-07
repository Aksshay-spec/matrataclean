// server/modules/bank/utils/requestParams.ts

/** A route param / query value as a plain string (Express may give an array). */
function firstValue(value: unknown): string | undefined {
  if (Array.isArray(value)) return firstValue(value[0]);
  return typeof value === "string" ? value : undefined;
}

/** `req.params.xxx` -> string ("" if it is missing). */
export function routeParam(value: unknown): string {
  return firstValue(value) ?? "";
}

/** `req.query.xxx` -> trimmed string, or undefined if missing / blank. */
export function queryString(value: unknown): string | undefined {
  const text = firstValue(value)?.trim();
  return text ? text : undefined;
}