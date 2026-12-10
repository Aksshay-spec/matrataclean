// server/modules/center/utils/centerDirectory.mapper.ts
import type { Center } from "@prisma/client";
import type { CenterDirectoryEntry } from "../types/center.types";

/** Keeps only what Agents / Centers need to pick a center (see the type). */
export function toCenterDirectoryEntry(center: Center): CenterDirectoryEntry {
  return {
    id: center.id,
    displayCode: center.displayCode,
    centerName: center.centerName,
    doctorName: center.doctorName,
    counsellorName: center.counsellorName,
    address: center.address,
    city: center.city,
    state: center.state,
    status: center.status,
  };
}