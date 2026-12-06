//server/shared/notification/providers/mailProvider.ts
import nodemailer, { type Transporter } from "nodemailer";
import type { Attachment } from "nodemailer/lib/mailer";
import { env } from "../../../config/env";

/**
 * Thin wrapper around nodemailer. Keeps the transport creation lazy
 * (built once, on first send) and isolated behind a single `send()` so
 * that swapping Gmail for SES/SendGrid/etc. later only means editing
 * this one file — nothing above it needs to change.
 */
class MailProvider {
  private transporter: Transporter | null = null;

  private getTransporter(): Transporter {
    if (!this.transporter) {
      if (!env.MAIL_USER || !env.MAIL_PASS) {
        throw new Error(
          "MAIL_USER / MAIL_PASS is missing. Please check your .env file.",
        );
      }

      this.transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: env.MAIL_USER,
          pass: env.MAIL_PASS, // Gmail App Password (not the account password)
        },
      });
    }

    return this.transporter;
  }

  async send(
    to: string | string[],
    subject: string,
    html: string,
    attachments?: Attachment[],
  ): Promise<void> {
    const transporter = this.getTransporter();

    await transporter.sendMail({
      from: `"${env.MAIL_FROM_NAME}" <${env.MAIL_USER}>`,
      to: Array.isArray(to) ? to.join(",") : to,
      subject,
      html,
      ...(attachments && attachments.length > 0 ? { attachments } : {}),
    });
  }
}

export const mailProvider = new MailProvider();