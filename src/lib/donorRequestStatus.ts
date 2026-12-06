//frontend/src/lib/donorRequestStatus.ts
// CHANGED — "DOCUMENT_CREATION" added, right before "PICKED_UP". It's
// now the status that triggers document/billing creation (see
// donorRequest.service.ts on the backend); PICKED_UP is later in the
// flow and purely informational.
export type DonorRequestStatus =
  | "REQUESTED"
  | "PENDING"
  | "APPROVED"
  | "DOCUMENT_CREATION"
  | "PICKED_UP"
  | "COMPLETED"
  | "CANCELLED";

export const REQUEST_STATUSES: DonorRequestStatus[] = [
  "REQUESTED",
  "PENDING",
  "APPROVED",
  "DOCUMENT_CREATION",
  "PICKED_UP",
  "COMPLETED",
  "CANCELLED",
];

// Requirement #1 — customer-facing labels. The enum values in code/DB
// never change; only what's displayed does. REQUESTED and PENDING both
// map to "Profile Initiated" since a request always starts in one of
// those two (the backend currently always creates as REQUESTED).
export const STATUS_LABELS: Record<DonorRequestStatus, string> = {
  REQUESTED: "REQUESTED",
  PENDING: "Profile Initiated",
  APPROVED: "Profile Created",
  DOCUMENT_CREATION: "Document Creation",
  PICKED_UP: "Picked Up",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function requestStatusLabel(status?: string | null): string {
  if (!status) return "—";
  return STATUS_LABELS[status as DonorRequestStatus] ?? status;
}

// Once a request lands in one of these, it's final — mirrors the
// backend's terminal-state guard in donorRequest.service.ts.
export const TERMINAL_STATUSES: DonorRequestStatus[] = [
  "COMPLETED",
  "CANCELLED",
];

// Requirement #2 — once Admin has moved a request to APPROVED ("Profile
// Created"), this is the only set of statuses the CENTER may move it
// to next. REQUESTED/PENDING (pre-approval) and ASSIGNED/IN_PROCESS/
// REJECTED (admin & sub-agent-only states) are intentionally excluded.
//
// CHANGED — "DOCUMENT_CREATION" added ahead of "PICKED_UP", mirroring
// its new position in the enum and its new role as the step that
// triggers document/billing creation.
export const CENTER_NEXT_STATUSES: DonorRequestStatus[] = [
  "DOCUMENT_CREATION",
  "PICKED_UP",
  "COMPLETED",
  "CANCELLED",
];

// The center's status control is only unlocked once a request has been
// approved, and only until it hits a terminal status.
export function isCenterStatusEditable(status: DonorRequestStatus): boolean {
  return (
    (status === "APPROVED" ||
      status === "DOCUMENT_CREATION" ||
      status === "PICKED_UP") &&
    !TERMINAL_STATUSES.includes(status)
  );
}

export function isStatusOptionDisabled(
  currentStatus: DonorRequestStatus,
  optionStatus: DonorRequestStatus,
): boolean {
  if (TERMINAL_STATUSES.includes(currentStatus)) {
    return optionStatus !== currentStatus;
  }
  if (optionStatus === "REQUESTED" && currentStatus !== "REQUESTED") {
    return true;
  }
  // CHANGED — this guard used to apply to "PICKED_UP" (require
  // APPROVED first). It now applies to "DOCUMENT_CREATION", which took
  // over that position and responsibility in the flow.
  if (
    optionStatus === "DOCUMENT_CREATION" &&
    currentStatus !== "APPROVED" &&
    currentStatus !== "DOCUMENT_CREATION"
  ) {
    return true;
  }
  // NEW — PICKED_UP now requires DOCUMENT_CREATION to have happened
  // first (or is already PICKED_UP, a no-op re-save).
  if (
    optionStatus === "PICKED_UP" &&
    currentStatus !== "DOCUMENT_CREATION" &&
    currentStatus !== "PICKED_UP"
  ) {
    return true;
  }
  return false;
}

// Requirement #3 — one row per status transition, already produced by
// RequestHistory on the backend. changedBy is resolved server-side so
// the timeline can show a name instead of a bare user id.
export type RequestHistoryEntry = {
  id: string;
  oldStatus: DonorRequestStatus | null;
  newStatus: DonorRequestStatus;
  remarks?: string | null;
  createdAt: string;
  changedBy?: { id: string; name: string; role?: string } | null;
};

export function mapHistoryEntry(raw: any): RequestHistoryEntry {
  return {
    id: raw.id,
    oldStatus: raw.oldStatus ?? null,
    newStatus: raw.newStatus,
    remarks: raw.remarks ?? null,
    createdAt: raw.createdAt,
    changedBy: raw.changedBy ?? null,
  };
}