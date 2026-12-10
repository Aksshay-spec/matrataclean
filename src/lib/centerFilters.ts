// src/lib/centerFilters.ts
import type { Center } from "@/types/center";

/** Free-text search over the main columns of the Centers list. */
export function filterCenters(centers: Center[], search: string): Center[] {
  const query = search.trim().toLowerCase();
  if (!query) return centers;

  return centers.filter(
    (center) =>
      center.centerName.toLowerCase().includes(query) ||
      center.displayCode?.toLowerCase().includes(query) ||
      center.city?.toLowerCase().includes(query) ||
      center.state?.toLowerCase().includes(query) ||
      center.contactPerson?.toLowerCase().includes(query),
  );
}