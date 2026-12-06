// server/shared/notification/invoice/invoiceNotification.service.ts
//
// E-mails the invoice (PDF attached) to the owning CENTER's mail id the
// moment a charge is marked paid:
//
//   • sendPlatformChargeInvoice — when a request's platform charge becomes
//     paid ("Platform Charge Paid"; it then shows under the Paid tab of
//     Admin → Bills & Invoices).
//   • sendPolicyChargeInvoice   — when a request's policy charge becomes
//     paid ("Policy Charge Paid"; Admin → Policy Payments).
//
// CHANGED — the attached PDF is now the ART Bank invoice on the Matrata
// letterhead (logo, watermark, bank details, payment mode …), built by
// buildInvoice.ts — the exact same file the "Invoice" button on Bills &
// Invoices downloads.
//
// Both are fire-and-forget safe: they never throw, so a mail / PDF problem
// can never break the payment flow that triggered them. Failures are
// written through the existing `logger`. Recipient resolution (center.email)
// is done by notificationService.notifyCenter(), so a center only ever
// receives its own invoices.
import { prisma } from "../../../config/db";
import { logger } from "../../logger/logger";
import { notificationService } from "../notification.service";
import { invoiceChargeLabel, type InvoiceKind } from "./generateInvoicePdf";
import { buildInvoice } from "./buildInvoice";

const MODULE = "INVOICE";

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isNaN(n) ? null : n;
};

const money = (v: unknown): string => {
  const n = num(v);
  return n === null
    ? "\u2014"
    : `Rs. ${n.toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;
};

async function loadRequest(documentRequestId: string) {
  return prisma.documentRequest.findUnique({
    where: { id: documentRequestId },
    include: {
      donor: {
        select: { fullName: true, aadhaarNumber: true, displayCode: true },
      },
      center: {
        select: { id: true, centerName: true, displayCode: true, email: true },
      },
    },
  });
}

async function sendInvoice(
  kind: InvoiceKind,
  documentRequestId: string,
  requestId?: string,
) {
  const event =
    kind === "POLICY" ? "POLICY_CHARGE_INVOICE_SENT" : "PLATFORM_CHARGE_INVOICE_SENT";

  try {
    const r = await loadRequest(documentRequestId);
    if (!r) return;

    if (!r.center?.email) {
      await logger.logFailed({
        module: MODULE,
        event: `${event.replace("_SENT", "")}_SKIPPED`,
        message: "Invoice not e-mailed — center has no e-mail id on record",
        requestId,
        metadata: { documentRequestId, centerId: r.centerId },
      });
      return;
    }

    // Amount shown in the mail body (the PDF computes its own from the
    // same columns).
    let amount: unknown;
    if (kind === "POLICY") {
      const row = r as any;
      const healthPremium = num(row.policyChargeHealthPolicyPremium);
      const lifePremium = num(row.policyChargeLifePolicyPremium);
      const premiumSum =
        healthPremium === null && lifePremium === null
          ? null
          : (healthPremium ?? 0) + (lifePremium ?? 0);
      amount = num(row.policyChargeAmount) ?? premiumSum;
    } else {
      amount = r.platformChargeAmount;
    }

    // ART Bank invoice — Matrata letterhead format.
    const invoice = await buildInvoice(documentRequestId, kind);

    const label = invoiceChargeLabel(kind);

    await notificationService.notifyCenter({
      module: MODULE,
      event,
      title: `Invoice ${r.displayCode} — ${label} Paid`,
      message: `Your ${label.toLowerCase()} for document request ${r.displayCode} has been marked paid. The invoice (${invoice.billNo}) is attached to this e-mail as a PDF.`,
      requestId,
      centerId: r.centerId,
      metadata: {
        requestCode: r.displayCode,
        billNo: invoice.billNo,
        donor: r.donor?.fullName ?? "\u2014",
        charge: label,
        amount: money(amount),
        status: "PAID",
      },
      attachments: [
        {
          filename: invoice.filename,
          content: invoice.buffer,
          contentType: "application/pdf",
        },
      ],
    });
  } catch (err) {
    await logger
      .logFailed({
        module: MODULE,
        event: `${event.replace("_SENT", "")}_FAILED`,
        message: "Failed to generate / send invoice mail",
        requestId,
        metadata: {
          documentRequestId,
          error: err instanceof Error ? err.message : String(err),
        },
      })
      .catch(() => undefined);
  }
}

export const invoiceNotificationService = {
  /** Platform charge just became paid → mail the invoice to the center. */
  sendPlatformChargeInvoice(documentRequestId: string, requestId?: string) {
    return sendInvoice("PLATFORM", documentRequestId, requestId);
  },

  /** Policy charge just became paid → mail the invoice to the center. */
  sendPolicyChargeInvoice(documentRequestId: string, requestId?: string) {
    return sendInvoice("POLICY", documentRequestId, requestId);
  },
};