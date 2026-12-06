//server/shared/utils/generateDisplayCode.ts
export function generateDisplayCode(
  id: string,
  module: string,
): string {
  const now = new Date();

  const timestamp =
    now.getFullYear().toString() +
    String(now.getMonth() + 1).padStart(2, "0") +
    String(now.getDate()).padStart(2, "0") +
    String(now.getHours()).padStart(2, "0") +
    String(now.getMinutes()).padStart(2, "0") +
    String(now.getSeconds()).padStart(2, "0");

  const shortId = id.replace(/-/g, "").substring(0, 6).toUpperCase();

  return `MATRATA-${module.toUpperCase()}-${timestamp}-${shortId}`;
}