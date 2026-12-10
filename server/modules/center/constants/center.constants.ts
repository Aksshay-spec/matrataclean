// server/modules/center/constants/center.constants.ts

/** Every status a center can have. */
export const CENTER_STATUSES = [
  "PENDING",
  "ACTIVE",
  "INACTIVE",
  "SUSPENDED",
] as const;

/** Relations loaded with every center the admin sees. */
export const CENTER_INCLUDE = { businessRule: true } as const;