// server/modules/requestDocument/utils/generateDonorAffidavitPdf.ts
// Standalone "Donor's Affidavit" PDF — a separate document from the main
// Form 13 / Form-M1 / Form 14A bundle produced by generateDonorDocumentPdf.ts.
// Kept as its own file (rather than an extra page appended to that
// generator) so the two documents can be downloaded independently.
//
// The physical affidavit is a plain notarised page of text — no ART Bank
// letterhead, logo watermark, or footer band — so this generator draws
// none of that; it's just the affidavit content on a blank A4 page.
//
// Also deliberately does NOT include the handwritten file/registration
// number (e.g. "18/2026-27/105/2009/......") that appears on the physical,
// signed affidavit, and does NOT attempt to reproduce a notary seal or
// stamp — this is a plain generated template, not a facsimile of a
// signed/sealed original.
//
// Requires: npm install pdfkit && npm install --save-dev @types/pdfkit
import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";

// ─── Authorised-signatory seal + signature ─────────────────────────────────
// Transparent PNG, shared with generateDonorUndertakingPdf.ts (which imports
// drawSeal from here). Drop the image at public/matrata-seal.png or override
// via env var. If the file is missing, the PDF is still generated, just
// without the seal.
const SEAL_PATH =
  process.env.ART_BANK_SEAL_PATH ||
  path.resolve(process.cwd(), "public", "matrata-seal.png");
const SEAL_ASPECT = 360 / 517; // image width / height
export const SEAL_HEIGHT = Number(process.env.ART_BANK_SEAL_HEIGHT || 200);

export function sealAvailable(): boolean {
  try {
    return fs.existsSync(SEAL_PATH);
  } catch {
    return false;
  }
}

// Draws the seal with its top-left corner at (x, y). Never throws.
export function drawSeal(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  height: number = SEAL_HEIGHT,
) {
  try {
    if (!sealAvailable()) return;
    doc.image(SEAL_PATH, x, y, {
      width: height * SEAL_ASPECT,
      height,
    });
  } catch {
    // A seal problem must never stop the document from being generated.
  }
}

export function sealWidth(height: number = SEAL_HEIGHT): number {
  return height * SEAL_ASPECT;
}

const ART_BANK = {
  name: process.env.ART_BANK_NAME || "Matrata Private Limited",
};

// ─── Affidavit starting-position layouts ───────────────────────────────────
// "full"  — normal layout, text starts at the usual top margin.
// "half"  — on the FIRST page only, text starts about halfway down the
//           page. Any further pages the affidavit spills onto start at
//           the normal top margin as usual.
// "forty" — same idea as "half", but starting at the ratio below instead
//           of 50%.
//
// This is a preview-facing frontend concern too (the on-screen "View"
// dialog needs to mimic the same starting position) — see
// src/lib/affidavitLayout.ts, which keeps its own copy of the same ratio
// since server code can't import from src/. If you change the value
// below, change it there too.
export type AffidavitLayout = "full" | "half" | "forty";

// ─── The ONE place to edit the "40%" starting point on the server. Every
// other place that needs this ratio reads it from here. ────────────────────
const AFFIDAVIT_FORTY_PERCENT_RATIO = 0.4;

export const AFFIDAVIT_LAYOUT_START_RATIO: Record<AffidavitLayout, number> = {
  full: 0,
  half: 0.5,
  forty: AFFIDAVIT_FORTY_PERCENT_RATIO,
};

// Same donor shape used by generateDonorDocumentPdf.ts — only the fields
// the affidavit actually needs are read.
export interface DonorForAffidavitPdf {
  fullName: string;
  spouseName?: string | null;
  dateOfBirth?: Date | string | null;
  maritalStatus?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  doctorName?: string | null;
  counsellorName?: string | null;
  consultationDate?: Date | string | null;
}

const DASH = "\u2014";

function fmt(value?: string | number | null): string {
  if (value === null || value === undefined) return DASH;
  const str = String(value).trim();
  return str.length ? str : DASH;
}

function fmtDate(value?: Date | string | null): string {
  if (!value) return DASH;
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return DASH;
  return d.toLocaleDateString("en-GB");
}

function calcAge(dob?: Date | string | null): string {
  if (!dob) return DASH;
  const d = dob instanceof Date ? dob : new Date(dob);
  if (isNaN(d.getTime())) return DASH;
  const diff = Date.now() - d.getTime();
  const age = Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000));
  return String(age);
}

export function generateDonorAffidavitPdf(
  donor: DonorForAffidavitPdf,
  layout: AffidavitLayout = "full",
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      // Plain page — no letterhead/footer, so just ordinary document
      // margins on every side.
      const doc = new PDFDocument({
        size: "A4",
        margins: { top: 60, bottom: 60, left: 50, right: 50 },
        bufferPages: true,
      });
      const chunks: Buffer[] = [];
      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const PAGE_W = doc.page.width;
      const LEFT = doc.page.margins.left;
      const CONTENT_W = PAGE_W - LEFT - doc.page.margins.right;

      // "half" / "forty" layouts only push the starting position down on
      // this very first page — every later page PDFKit adds via
      // ensureSpace()'s doc.addPage() below starts at the normal margin,
      // since we only touch doc.y once, before any content is written.
      const startRatio = AFFIDAVIT_LAYOUT_START_RATIO[layout] ?? 0;
      if (startRatio > 0) {
        doc.y = doc.page.height * startRatio;
      }

      function pageBottomLimit(): number {
        return doc.page.height - doc.page.margins.bottom;
      }

      function ensureSpace(neededHeight: number) {
        if (doc.y + neededHeight > pageBottomLimit()) {
          doc.addPage();
        }
      }

      function field(label: string, value: string) {
        doc.font("Helvetica-Bold").text(`${label}: `, { continued: true });
        doc.font("Helvetica").text(value);
      }

      // ═══════════════════════════════════════════════════════════════
      // Donor's Affidavit
      //
      // NOTE: "years married" isn't captured anywhere on the Donor record
      // today (only `maritalStatus` is), so it renders as an em-dash
      // placeholder like every other missing field on this document. Add
      // a field for it on the donor if you want this populated
      // automatically.
      // ═══════════════════════════════════════════════════════════════
      doc
        .fontSize(12)
        .font("Helvetica-Bold")
        .text("Donor's Affidavit", { align: "center", underline: true });
      doc.moveDown(1);
      doc.fontSize(10.5).font("Helvetica");

      const age = calcAge(donor.dateOfBirth);
      const spousePrefix =
        donor.maritalStatus?.toLowerCase() === "married" ? "W/o" : "D/o";
      const yearsMarried = DASH;
      const address = [donor.address, donor.city, donor.state]
        .filter(Boolean)
        .join(", ");

      doc.text(
        `I Mrs ${fmt(donor.fullName)} ${spousePrefix} ${fmt(
          donor.spouseName,
        )}, Address- ${fmt(
          address,
        )} do hereby Solemnly Affirm and Depose as under:`,
        { align: "justify" },
      );
      doc.moveDown(0.75);

      const items = [
        `1. That I am ${fmt(age)} years old. The affidavit/Proof of my age are attached along with / I do not have age proof but I confirm that I am above ${fmt(age)} years.`,
        `2. That I am married to Mr. ${fmt(donor.spouseName)} from the last ${yearsMarried} years. The affidavit of our marriage/proof is attached along with / I do not have marriage proof but I confirm that I am married for the past ${yearsMarried} years.`,
        `3. That I shall provide my identity and residence proof as well as my husband's Identity and Residence proof.`,
        `4. That I with the consent of my husband have agreed to donate my eggs.`,
        `5. I have had a full discussion with Dr ${fmt(donor.doctorName)}, ${ART_BANK.name} ( ART BANK ), Jaipur on ${fmtDate(donor.consultationDate)}.`,
        `6. I have been counselled by ${fmt(donor.counsellorName)}, Counselor, on ${fmtDate(donor.consultationDate)}.`,
        `7. I understand that there will be no direct or indirect contact between me and the recipient/intended Parents, and my personal identity will not be disclosed to the recipient or to the child born through the use of my gamete, except as may be directed by a court of law.`,
        `8. I understand that I shall have no rights whatsoever on the resulting offspring and vice versa.`,
        `9. I shall execute all the documents which are required from time to time.`,
        `10. I have agreed to donate my oocytes/eggs at my own free will and after understanding the legal, medical procedures and their associated risks and obligations involved.`,
        `11. I have not been allured by any person from the ART Clinic to make egg donation.`,
        `12. I have not donated my eggs ever in my life. I have not been transfused with blood or blood products in the last six months.`,
        `13. That the Commissioning Couple has purchased General Health Insurance on my name for Rs. Three Lakh amount.`,
        `14. That the contents stated in this affidavit are true and correct and I undertake to indemnify and keep the ART BANK indemnified, if any statement or fact stated by me is incorrect or false.`,
        `15. I shall disclose all the material information including that related to the mental and physical health.`,
        `16. I have been read over the contents of the affidavit in local language and after understanding the contents, I have executed this affidavit out of my own free will and with the consent of my husband.`,
      ];

      for (const item of items) {
        const h = doc.heightOfString(item, {
          width: CONTENT_W,
          align: "justify",
        });
        ensureSpace(h + 10);
        doc.text(item, { align: "justify" });
        doc.moveDown(0.5);
      }

      ensureSpace(30);
      doc.moveDown(0.5);
      doc.text("DEPONENT", { align: "right" });

      // Keep VERIFICATION, DATE/PLACE, DEPONENT and the seal together on one
      // page (the seal is large, so this block moves to the next page as a
      // whole rather than leaving the seal alone on its own page).
      ensureSpace(160 + (sealAvailable() ? SEAL_HEIGHT + 20 : 0));
      doc.moveDown(1.5);
      doc
        .fontSize(11)
        .font("Helvetica-Bold")
        .text("VERIFICATION", { align: "center", underline: true });
      doc.moveDown(0.5);
      doc.fontSize(10.5).font("Helvetica");
      doc.text(
        "Verified at Jaipur on the date that the contents of the affidavit are true and correct to the best of my knowledge and nothing has been concealed therefrom.",
        { align: "justify" },
      );

      ensureSpace(70);
      doc.moveDown(1.5);
      field("DATE", DASH);
      field("PLACE", "");
      doc.moveDown(1);
      doc.text("DEPONENT", { align: "right" });

      // ── Seal at the very end of the affidavit (bottom-right) ──
      if (sealAvailable()) {
        ensureSpace(SEAL_HEIGHT + 20); // moves to a new page if it won't fit
        doc.moveDown(0.5);
        drawSeal(doc, LEFT + CONTENT_W - sealWidth(), doc.y);
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}