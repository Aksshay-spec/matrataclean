// server/shared/notification/invoice/buildInvoice.ts
//
// Loads everything the invoice needs from the database and renders the PDF
// (letterhead format — see generateInvoicePdf.ts). One function used by BOTH:
//   • the Bills & Invoices "Invoice" button  (requestDocumentInvoice.controller)
//   • the invoice e-mail                     (invoiceNotification.service)
// so the PDF a center downloads and the PDF that is mailed are identical.
import { prisma } from "../../../config/db";
import {
  generateInvoicePdf,
  type InvoiceItem,
  type InvoiceKind,
  type InvoicePdfData,
} from "./generateInvoicePdf";

const DASH = "\u2014";

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isNaN(n) ? null : n;
};

const fmtDate = (value?: Date | string | null): string => {
  if (!value) return DASH;
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return DASH;
  return d.toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata" });
};

/** "addr, city, state" — skips city/state if the address already has them. */
function joinAddress(...parts: Array<string | null | undefined>): string {
  let out = "";
  for (const raw of parts) {
    const p = (raw ?? "").trim();
    if (!p) continue;
    if (out.toLowerCase().includes(p.toLowerCase())) continue;
    out = out ? `${out}, ${p}` : p;
  }
  return out;
}

// ─────────────────────────────────────────────────────────────────────────
// Line items for the platform charge.
//
// The database stores ONE amount (DocumentRequest.platformChargeAmount).
// The sample invoice splits it into four lines, so the three fixed
// components below are configurable and "EXPENSES" is whatever is left of
// the stored amount — the lines therefore ALWAYS add up to the stored
// amount. Defaults match the sample (5000 / 3000 / 1000).
// If the stored amount is too small to cover the fixed components, the
// invoice falls back to a single "Platform Charge" line.
// ─────────────────────────────────────────────────────────────────────────
const FACILITATION = Number(process.env.ART_BANK_INVOICE_FACILITATION ?? 5000);
const INSURANCE = Number(process.env.ART_BANK_INVOICE_INSURANCE ?? 3000);
const AFFIDAVIT = Number(process.env.ART_BANK_INVOICE_AFFIDAVIT ?? 1000);

function platformItems(total: number): InvoiceItem[] {
  const fixed = FACILITATION + INSURANCE + AFFIDAVIT;
  if (total <= fixed) {
    return [{ description: "Platform Charge", amount: total }];
  }
  return [
    { description: "EXPENSES", amount: total - fixed },
    { description: "Facilitation Charges", amount: FACILITATION },
    { description: "Insurance", amount: INSURANCE },
    { description: "Affidavit & Notary etc", amount: AFFIDAVIT },
  ];
}

export interface BuiltInvoice {
  buffer: Buffer;
  filename: string;
  billNo: string;
  centerId: string;
  documentRequestId: string;
}

/**
 * Bill number "MD/<year>/<seq>": <seq> is this document request's position
 * (oldest = 1) among all document requests created in the same calendar
 * year (IST). Derived from the data, so it is stable and needs no extra
 * column / migration.
 */
async function computeBillNo(
  id: string,
  createdAt: Date,
): Promise<string> {
  const year = Number(
    createdAt.toLocaleString("en-US", {
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }),
  );
  const yearStart = new Date(`${year}-01-01T00:00:00+05:30`);
  const yearEnd = new Date(`${year + 1}-01-01T00:00:00+05:30`);

  const before = await prisma.documentRequest.count({
    where: {
      createdAt: { gte: yearStart, lt: yearEnd },
      OR: [
        { createdAt: { lt: createdAt } },
        { createdAt: createdAt, id: { lt: id } },
      ],
    },
  });
  return `MD/${year}/${before + 1}`;
}

export async function buildInvoice(
  documentRequestId: string,
  kind: InvoiceKind = "PLATFORM",
): Promise<BuiltInvoice> {
  const r = await prisma.documentRequest.findUnique({
    where: { id: documentRequestId },
    include: {
      donor: {
        select: {
          fullName: true,
          displayCode: true,
          spouseName: true,
          maritalStatus: true,
          address: true,
          city: true,
          state: true,
        },
      },
      center: {
        select: {
          centerName: true,
          address: true,
          city: true,
          state: true,
        },
      },
      payments: {
        where: { type: kind },
        orderBy: { createdAt: "desc" },
      },
      // Pickup date = when the linked donor request was moved to PICKED_UP
      donorRequest: {
        select: {
          history: {
            where: { newStatus: "PICKED_UP" },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: { createdAt: true },
          },
        },
      },
    },
  });

  if (!r) throw new Error("Document request not found.");

  const row = r as any;

  // ── Items + amount ─────────────────────────────────────────────────
  let items: InvoiceItem[];
  let paid: boolean;
  let paidAt: Date | null = null;

  if (kind === "POLICY") {
    const healthPremium = num(row.policyChargeHealthPolicyPremium);
    const lifePremium = num(row.policyChargeLifePolicyPremium);
    const premiumSum =
      healthPremium === null && lifePremium === null
        ? null
        : (healthPremium ?? 0) + (lifePremium ?? 0);
    const amount = num(row.policyChargeAmount) ?? premiumSum ?? 0;

    const refs: string[] = [];
    if (row.policyChargeHealthPolicyNo)
      refs.push(`Health Policy No. ${row.policyChargeHealthPolicyNo}`);
    if (row.policyChargeLifePolicyNo)
      refs.push(`Life Policy No. ${row.policyChargeLifePolicyNo}`);

    items = [
      {
        description: refs.length
          ? `Policy Charge (${refs.join(", ")})`
          : "Policy Charge",
        amount,
      },
    ];
    paid = !!row.policyChargePaid;
    paidAt = row.policyChargePaidAt ?? null;
  } else {
    items = platformItems(num(r.platformChargeAmount) ?? 0);
    paid = !!r.platformChargePaid;
  }

  // ── Payment mode: credit vs gateway ────────────────────────────────
  const paidPayment = r.payments.find((p) => p.status === "PAID");
  if (!paidAt && paidPayment) {
    paidAt = paidPayment.paidAt ?? paidPayment.updatedAt;
  }

  let paymentMode: string;
  let paymentNote: string | null = null;

  if (kind === "POLICY") {
    if (paid) {
      paymentMode = "Policy Payment (SafeTree)";
      paymentNote = `Paid on ${fmtDate(paidAt)}`;
    } else {
      paymentMode = "Payment Pending";
    }
  } else if (paidPayment) {
    // Settled through Cashfree
    paymentMode = r.paidUsingCredit
      ? "Credit Limit (settled via Payment Gateway)"
      : "Payment Gateway (Cashfree)";
    paymentNote = [
      paidPayment.cfOrderId ? `Ref: ${paidPayment.cfOrderId}` : null,
      `Paid on ${fmtDate(paidAt)}`,
    ]
      .filter(Boolean)
      .join(" \u2022 ");
  } else if (paid) {
    // Marked paid but no gateway record on file
    paymentMode = r.paidUsingCredit ? "Credit Limit (settled)" : "Paid";
  } else if (r.paidUsingCredit) {
    paymentMode = "Credit Limit";
    paymentNote = "Payment deferred under the center's credit limit";
  } else {
    paymentMode = "Payment Pending";
    paymentNote = "Not paid yet";
  }

  // ── Bill number / pickup / place ───────────────────────────────────
  const billNo = await computeBillNo(r.id, r.createdAt);
  const pickupDate = row.donorRequest?.history?.[0]?.createdAt ?? null;

  // "Radha W/O Rohit" — same relation wording as the donor document
  const donorName = r.donor.spouseName
    ? `${r.donor.fullName} ${
        r.donor.maritalStatus?.toLowerCase() === "married" ? "W/O" : "D/O"
      } ${r.donor.spouseName}`
    : r.donor.fullName;

  const data: InvoicePdfData = {
    kind,
    billNo,
    donorName,
    donorAddress: joinAddress(r.donor.address, r.donor.city, r.donor.state),
    donorDisplayCode: r.donor.displayCode,
    centerName: r.center.centerName,
    centerAddress: joinAddress(
      r.center.address,
      r.center.city,
      r.center.state,
    ),
    pickupDate,
    place: r.center.city || r.donor.city || null,
    paymentMode,
    paymentNote,
    items,
  };

  const buffer = await generateInvoicePdf(data);

  return {
    buffer,
    filename: `Invoice-${r.displayCode}${kind === "POLICY" ? "-Policy" : ""}.pdf`,
    billNo,
    centerId: r.centerId,
    documentRequestId: r.id,
  };
}