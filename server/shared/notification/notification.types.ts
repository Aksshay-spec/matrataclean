//server/shared/notification/notification.types.ts

/**
 * Who a notification can go to. Only "ADMIN" is wired up today.
 * "CENTER" / "AGENT" are already modeled here so wiring them later is just
 * a matter of filling in `resolveRecipients()` in notification.service.ts
 * — no changes needed at any call site.
 */
export type NotificationRecipientRole = "ADMIN" | "CENTER" | "AGENT";

export interface NotificationRecipient {
  role: NotificationRecipientRole;
  email: string;
  name?: string;
  /**
   * Ties this recipient to the record they're allowed to see, e.g. a
   * CENTER's own centerId. Not used for ADMIN (admin sees everything).
   * Will be used later to make sure a center only ever receives mail
   * about ITS OWN donors/requests/payments, never another center's.
   */
  scopeId?: string;
}

/**
 * One notification-worthy event. Deliberately shaped like `LogEntry`
 * (module/event/message/metadata/requestId) so the same call site can
 * feed both `logger.logSuccess(...)` and `notificationService.notifyAdmin(...)`
 * with matching data.
 */
/** A file attached to a notification mail (e.g. an invoice PDF). */
export interface NotificationAttachment {
  filename: string;
  content: Buffer;
  contentType?: string;
}

export interface NotificationEvent {
  /** Logical module, mirrors logger's `module`, e.g. "CENTER", "DONOR", "PAYMENT". */
  module: string;
  /** Logical event name, mirrors logger's `event` constants. */
  event: string;
  /** Short human title — used as the email subject line. */
  title: string;
  /** Human readable summary shown in the email body. */
  message: string;
  /** Extra structured data rendered as a table in the email. */
  metadata?: Record<string, unknown>;
  /**
   * Center this event belongs to (if any). Unused for ADMIN notifications
   * today; required later to scope CENTER-role notifications so a center
   * only gets mail about its own data.
   */
  centerId?: string | null;
  requestId?: string;
  /** Optional files sent along with the mail (same files for every recipient). */
  attachments?: NotificationAttachment[];
}