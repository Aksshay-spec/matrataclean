//server/shared/notification/notification.service.ts
import { mailProvider } from "./providers/mailProvider";
import { logger } from "../logger/logger";
import { env } from "../../config/env";
import { prisma } from "../../config/db";
import type {
  NotificationEvent,
  NotificationRecipient,
  NotificationRecipientRole,
} from "./notification.types";

class NotificationService {
  private async resolveRecipients(
    roles: NotificationRecipientRole[],
    event: NotificationEvent,
  ): Promise<NotificationRecipient[]> {
    const recipients: NotificationRecipient[] = [];

    for (const role of roles) {
      switch (role) {
        case "ADMIN": {
          if (env.ADMIN_NOTIFICATION_EMAIL) {
            recipients.push({
              role: "ADMIN",
              email: env.ADMIN_NOTIFICATION_EMAIL,
              name: "Admin",
            });
          }
          break;
        }
        case "CENTER": {
          if (!event.centerId) break;

          const center = await prisma.center.findUnique({
            where: { id: event.centerId },
            select: { id: true, email: true, centerName: true },
          });

          if (center?.email) {
            recipients.push({
              role: "CENTER",
              email: center.email,
              name: center.centerName,
              scopeId: center.id,
            });
          }
          break;
        }
      }
    }

    return recipients;
  }

  private buildHtml(event: NotificationEvent): string {
    const rows = Object.entries(event.metadata ?? {})
      .map(([key, value]) => {
        const display =
          value === null || value === undefined
            ? "-"
            : typeof value === "object"
              ? JSON.stringify(value)
              : String(value);
        return `<tr>
          <td style="padding:6px 10px;border:1px solid #e2e2e2;color:#555;font-weight:600;white-space:nowrap;">${key}</td>
          <td style="padding:6px 10px;border:1px solid #e2e2e2;color:#222;">${display}</td>
        </tr>`;
      })
      .join("");

    return `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;">
        <h2 style="color:#1a1a1a;margin-bottom:4px;">${event.title}</h2>
        <p style="color:#444;font-size:14px;">${event.message}</p>
        ${
          rows
            ? `<table style="border-collapse:collapse;width:100%;margin-top:12px;font-size:13px;">${rows}</table>`
            : ""
        }
        <p style="color:#999;font-size:11px;margin-top:20px;">
          Module: ${event.module} &middot; Event: ${event.event}${
            event.requestId ? ` &middot; Request: ${event.requestId}` : ""
          }
        </p>
        <p style="color:#999;font-size:11px;">Automated notification from Matrata. Do not reply to this email.</p>
      </div>
    `;
  }

  /**
   * Core dispatcher. Deliberately never throws — a notification-mail
   * failure must never break the business flow that triggered it (center
   * creation, payment, etc). Failures are recorded via the existing
   * `logger` so they stay visible.
   */
  private async dispatch(
    roles: NotificationRecipientRole[],
    event: NotificationEvent,
  ): Promise<void> {
    try {
      const recipients = await this.resolveRecipients(roles, event);
      if (recipients.length === 0) return;

      const html = this.buildHtml(event);

      await Promise.all(
        recipients.map(async (recipient) => {
          try {
            await mailProvider.send(
              recipient.email,
              event.title,
              html,
              event.attachments,
            );
          } catch (err) {
            await logger.logFailed({
              module: "NOTIFICATION",
              event: "SEND_MAIL_FAILED",
              message: `Failed to send notification mail to ${recipient.role}`,
              requestId: event.requestId,
              metadata: {
                to: recipient.email,
                sourceModule: event.module,
                sourceEvent: event.event,
                error: err instanceof Error ? err.message : String(err),
              },
            });
          }
        }),
      );
    } catch (err) {
      await logger.logFailed({
        module: "NOTIFICATION",
        event: "DISPATCH_FAILED",
        message: "Notification dispatch failed",
        requestId: event.requestId,
        metadata: { error: err instanceof Error ? err.message : String(err) },
      });
    }
  }

  /**
   * Send this event to the Admin inbox.
   * Fire-and-forget from call sites — do NOT await if you don't want the
   * mail round-trip to add latency to the request; dispatch() already
   * swallows/logs its own errors so it's safe either way.
   */
  notifyAdmin(event: NotificationEvent): Promise<void> {
    return this.dispatch(["ADMIN"], event);
  }

  /**
   * Send this event to the owning Center's own inbox only.
   * Requires `event.centerId` to be set — resolveRecipients() looks that
   * center up and scopes the mail to it alone, so it never sees another
   * center's data.
   */
  notifyCenter(event: NotificationEvent): Promise<void> {
    return this.dispatch(["CENTER"], event);
  }
}

export const notificationService = new NotificationService();