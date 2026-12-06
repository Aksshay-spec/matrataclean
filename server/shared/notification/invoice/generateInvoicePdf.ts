// server/shared/notification/invoice/generateInvoicePdf.ts
//
// ART Bank invoice PDF. REPLACES the old plain invoice layout.
//
// Uses the exact same MATRATA letterhead (logo, "MATRATA ART BANK" heading,
// CIN | PAN | phone line, navy footer band with address + e-mail) and the
// same faint centered background logo as
//   server/modules/requestDocument/utils/generateDonorDocumentPdf.ts
// but the body is the invoice layout from the sample bill:
//   • three boxes  → Donor Details | Bill to | Bill No / Pickup / Place / Payment
//   • items table  → S.N | Description | Amount, with Total
//   • bottom boxes → Bank Details + terms | Certification + authorised signatory
//
// The letterhead helpers below are a COPY of the ones in
// generateDonorDocumentPdf.ts (that file is intentionally left untouched).
// If you ever change the letterhead there, mirror the change here.
//
// Used by:
//   • the "Invoice" button on Admin / Center → Bills & Invoices
//     (GET /api/request-documents/:id/invoice)
//   • the invoice e-mail sent to the center when a charge is paid
//     (invoiceNotification.service.ts)
//
// Requires: npm install pdfkit && npm install --save-dev @types/pdfkit
import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";

export type InvoiceKind = "PLATFORM" | "POLICY";

export interface InvoiceItem {
  description: string;
  amount: number;
}

export interface InvoicePdfData {
  kind: InvoiceKind;

  /** "MD/2026/281" */
  billNo: string;

  // Box 1 — Donor Details
  donorName: string;
  donorAddress?: string | null;
  donorDisplayCode?: string | null;

  // Box 2 — Bill to (the center)
  centerName: string;
  centerAddress?: string | null;

  // Box 3 — Bill No / Date of Pickup / Place / Payment
  pickupDate?: Date | string | null;
  place?: string | null;
  /** e.g. "Payment Gateway (Cashfree)" / "Credit Limit" / "Not paid yet" */
  paymentMode: string;
  /** Extra small line under the mode, e.g. "Ref: order_123 • 30/09/2026" */
  paymentNote?: string | null;

  items: InvoiceItem[];
}

// ─────────────────────────────────────────────────────────────────────────
// Fixed ART Bank identity (same env vars / defaults as the donor document)
// ─────────────────────────────────────────────────────────────────────────
const ART_BANK = {
  name: process.env.ART_BANK_NAME || "Matrata Private Limited",
  unitLabel: process.env.ART_BANK_UNIT_LABEL || "(Unit of Matrata Pvt. Ltd.)",
  regNo: process.env.ART_BANK_REG_NO || "RJ/AB/2024/11594/AB/JAIPUR/207",
  cinNo: process.env.ART_BANK_CIN_NO || "U86100RJ2024PTC093837",
  panNo: process.env.ART_BANK_PAN_NO || "AASCM0053G",
  phone: process.env.ART_BANK_PHONE || "+91 7303926501",
  address:
    process.env.ART_BANK_ADDRESS ||
    "104/10 First Floor, Madhyam Marg, Vijay Path, Mansarovar, Jaipur 302020 (Raj.)",
  email: process.env.ART_BANK_EMAIL || "matratalimited@gmail.com",
};

// ─────────────────────────────────────────────────────────────────────────
// Bank details + terms — AS IN THE SAMPLE INVOICE, word for word (including
// its spelling). Fix the wording here if you ever want to correct it.
// ─────────────────────────────────────────────────────────────────────────
const BANK_DETAILS = {
  bankName: process.env.ART_BANK_BILL_BANK_NAME || "YES BANK",
  accountNo: process.env.ART_BANK_BILL_ACCOUNT_NO || "103761900002707",
  ifsc: process.env.ART_BANK_BILL_IFSC || "YESB0001037",
};

const TERMS: string[] = [
  "1. ALL DISPUTES ARE SUBJECTED TOJAIPUR RAJASTHAN",
  "2. INTEREST RATE@ 24% P.A WILL BE CHARGEDIF THE POAYMENT NOT MADE WITHIN 30DAYS",
  "3. PAYMENTTERMS : WITHIN 3 DAYS FROM THE DATE OF PICKUP",
  "4. BY ACCOUNT PAYEE CHEQUE FAVOURING",
];

const CERTIFICATION =
  "CERTIFIED THAT PARTICULARS GIVEN ABOVE ARE TRUE AND CORRECT AND THE AMOUNT INDICATED REPRESENTS THE PRICE ACTUALLY CHARGED AND THERE IS NO FLOW OF ADDITIONALLYCONSIDERATION DIRECTLY FROM THE RECIEPIENT.";

// Brand colours / assets — identical to generateDonorDocumentPdf.ts
const BRAND_GREEN = "#1e6b3a";
const FOOTER_BG = "#0f2a3f";

const LOGO_PATH =
  process.env.ART_BANK_LOGO_PATH ||
  path.resolve(process.cwd(), "public", "matrata-logo.jpeg");

const SEAL_PATH =
  process.env.ART_BANK_SEAL_PATH ||
  path.resolve(process.cwd(), "public", "matrata-seal.png");
// The seal image is 360x517 (portrait). On the invoice it sits inside the
// signatory box, so it is drawn smaller than on the donor document.
const SEAL_HEIGHT = Number(process.env.ART_BANK_INVOICE_SEAL_HEIGHT || 92);
const SEAL_WIDTH = SEAL_HEIGHT * (360 / 517);

const WATERMARK_SIZE = Number(process.env.ART_BANK_WATERMARK_SIZE || 320);
const WATERMARK_OPACITY = Number(
  process.env.ART_BANK_WATERMARK_OPACITY || 0.07,
);

// ─────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────
const DASH = "\u2014";

function clean(value?: string | number | null): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function fmtDate(value?: Date | string | null): string {
  if (!value) return DASH;
  const d = value instanceof Date ? value : new Date(value);
  if (isNaN(d.getTime())) return DASH;
  return d.toLocaleDateString("en-GB", { timeZone: "Asia/Kolkata" });
}

function fmtAmount(n: number): string {
  return n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function invoiceChargeLabel(kind: InvoiceKind): string {
  return kind === "POLICY" ? "Policy Charge" : "Platform Charge";
}

// ─────────────────────────────────────────────────────────────────────────
// PDF generation
// ─────────────────────────────────────────────────────────────────────────
export function generateInvoicePdf(data: InvoicePdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      // Same margins as the donor document so letterhead/footer line up.
      const doc = new PDFDocument({
        size: "A4",
        margins: { top: 110, bottom: 70, left: 40, right: 40 },
        bufferPages: true,
      });
      const chunks: Buffer[] = [];
      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const PAGE_W = doc.page.width;
      const LEFT = doc.page.margins.left;
      const RIGHT = PAGE_W - doc.page.margins.right;
      const CONTENT_W = RIGHT - LEFT;
      const FOOTER_H = 44;

      let logoAvailable: boolean | null = null;
      function hasLogo(): boolean {
        if (logoAvailable === null) {
          try {
            logoAvailable = fs.existsSync(LOGO_PATH);
          } catch {
            logoAvailable = false;
          }
        }
        return logoAvailable;
      }

      let sealAvailable: boolean | null = null;
      function hasSeal(): boolean {
        if (sealAvailable === null) {
          try {
            sealAvailable = fs.existsSync(SEAL_PATH);
          } catch {
            sealAvailable = false;
          }
        }
        return sealAvailable;
      }

      // ── Faint, centered logo watermark (copy of donor document) ──────
      function drawWatermark() {
        if (!hasLogo()) return;
        const size = WATERMARK_SIZE;
        const x = (PAGE_W - size) / 2;
        const y = (doc.page.height - size) / 2;
        doc.save();
        doc.opacity(WATERMARK_OPACITY);
        doc.image(LOGO_PATH, x, y, { width: size, height: size });
        doc.opacity(1);
        doc.restore();
        doc.fillColor("#000000");
      }

      // ── Letterhead (copy of donor document) ──────────────────────────
      function drawLetterhead() {
        const top = 18;
        const logoSize = 46;
        const logoX = LEFT;
        const logoY = top;

        if (hasLogo()) {
          doc.image(LOGO_PATH, logoX, logoY, {
            width: logoSize,
            height: logoSize,
          });
        }

        const underLogoY = logoY + logoSize + 1;

        doc
          .font("Helvetica")
          .fontSize(4.28)
          .fillColor("#333333")
          .text("Reg. No.", logoX - 2, underLogoY, {
            width: logoSize + 12,
            align: "center",
          });

        doc
          .font("Helvetica-Bold")
          .fontSize(3.72)
          .fillColor("#333333")
          .text(ART_BANK.regNo, logoX - 6, underLogoY + 8, {
            width: logoSize + 24,
            align: "center",
            lineBreak: false,
          });

        const headingY = logoY;
        const subHeadingY = headingY + 28;
        const headingText = "MATRATA ART BANK";

        doc.font("Helvetica-Bold").fontSize(26.28);
        const totalWidth = doc.widthOfString(headingText);
        const startX = (PAGE_W - totalWidth) / 2;

        doc.fillColor(BRAND_GREEN).text("MATRATA", startX, headingY, {
          lineBreak: false,
        });
        const matrataWidth = doc.widthOfString("MATRATA");
        doc
          .fillColor("#000000")
          .text(" ART BANK", startX + matrataWidth, headingY, {
            lineBreak: false,
          });

        doc.font("Helvetica").fontSize(11.26);
        const subWidth = doc.widthOfString(ART_BANK.unitLabel);
        doc
          .fillColor("#1a1a1a")
          .text(ART_BANK.unitLabel, (PAGE_W - subWidth) / 2, subHeadingY, {
            lineBreak: false,
          });

        const cinLine = `CIN NO.: ${ART_BANK.cinNo}   |   PAN NO.: ${ART_BANK.panNo}   |   ${ART_BANK.phone}`;
        doc.font("Helvetica-Bold").fontSize(8.01);
        const cinWidth = doc.widthOfString(cinLine);
        doc
          .fillColor("#222222")
          .text(cinLine, (PAGE_W - cinWidth) / 2, subHeadingY + 18, {
            lineBreak: false,
          });

        const lineY = subHeadingY + 34;
        doc
          .moveTo(LEFT - 10, lineY)
          .lineTo(RIGHT + 10, lineY)
          .strokeColor("#1a1a1a")
          .lineWidth(0.8)
          .stroke();

        doc.y = doc.page.margins.top;
        doc.x = LEFT;
        doc.fillColor("#000000");
      }

      // ── Footer band (copy of donor document) ─────────────────────────
      function drawFooter() {
        const originalBottom = doc.page.margins.bottom;
        const y = doc.page.height - FOOTER_H;

        doc.page.margins.bottom = 0;

        doc.rect(0, y, PAGE_W, FOOTER_H).fill(FOOTER_BG);

        doc
          .font("Helvetica")
          .fontSize(8.89)
          .fillColor("#ffffff")
          .text(`Add: ${ART_BANK.address}`, LEFT, y + 12, {
            width: CONTENT_W,
            align: "center",
          });

        doc
          .font("Helvetica")
          .fontSize(8.89)
          .fillColor("#ffffff")
          .text(`Gmail ID: ${ART_BANK.email}`, LEFT, y + 26, {
            width: CONTENT_W,
            align: "center",
          });

        doc.page.margins.bottom = originalBottom;
        doc.fillColor("#000000");
      }

      // ═══════════════════════════════════════════════════════════════
      // Page setup
      // ═══════════════════════════════════════════════════════════════
      drawWatermark();
      drawLetterhead();

      const BORDER = "#000000";
      const PAD = 5;
      const FS = 8.5; // body font size — matches the sample's small print

      // Bottom limit of usable content on a page
      const bottomLimit = () =>
        doc.page.height - doc.page.margins.bottom - FOOTER_H - 6;

      function newPage() {
        drawFooter();
        doc.addPage();
        drawWatermark();
        drawLetterhead();
      }

      // ── "INVOICE" title ──────────────────────────────────────────────
      doc
        .font("Helvetica-Bold")
        .fontSize(10)
        .fillColor("#000000")
        .text("INVOICE", LEFT, doc.y, {
          width: CONTENT_W,
          align: "center",
          underline: true,
        });
      doc.moveDown(0.5);

      // ═══════════════════════════════════════════════════════════════
      // THREE BOXES
      // ═══════════════════════════════════════════════════════════════
      const BOX1_W = 165;
      const BOX3_W = 165;
      const BOX2_W = CONTENT_W - BOX1_W - BOX3_W;
      const boxTop = doc.y;

      type Run = { text: string; bold?: boolean; size?: number };
      // A box is a list of paragraphs; each paragraph is a list of runs.
      type Para = Run[];

      function measurePara(para: Para, width: number): number {
        let h = 0;
        const joined = para.map((r) => r.text).join("");
        const size = para[0]?.size ?? FS;
        const boldAny = para.some((r) => r.bold);
        doc.font(boldAny ? "Helvetica-Bold" : "Helvetica").fontSize(size);
        h = doc.heightOfString(joined, { width });
        return h;
      }

      function drawPara(para: Para, x: number, y: number, width: number) {
        para.forEach((run, i) => {
          const isLast = i === para.length - 1;
          doc
            .font(run.bold ? "Helvetica-Bold" : "Helvetica")
            .fontSize(run.size ?? FS)
            .fillColor("#000000")
            .text(
              run.text,
              i === 0 ? x : undefined,
              i === 0 ? y : undefined,
              { width, continued: !isLast },
            );
        });
      }

      function boxHeight(paras: Para[], width: number): number {
        const innerW = width - PAD * 2;
        let h = PAD * 2;
        paras.forEach((p, i) => {
          h += measurePara(p, innerW);
          if (i < paras.length - 1) h += 2;
        });
        return h;
      }

      function drawBox(paras: Para[], x: number, y: number, w: number, h: number) {
        doc.lineWidth(0.7).strokeColor(BORDER).rect(x, y, w, h).stroke();
        const innerW = w - PAD * 2;
        let cy = y + PAD;
        paras.forEach((p) => {
          drawPara(p, x + PAD, cy, innerW);
          cy += measurePara(p, innerW) + 2;
        });
      }

      // Box 1 — Donor Details
      const box1: Para[] = [
        [{ text: "Donor Details", bold: true }],
        [{ text: clean(data.donorName) || DASH }],
      ];
      if (clean(data.donorAddress)) {
        box1.push([{ text: `Add: ${clean(data.donorAddress)}` }]);
      }
      if (clean(data.donorDisplayCode)) {
        box1.push([{ text: `Donor ID: ${clean(data.donorDisplayCode)}` }]);
      }

      // Box 2 — Bill to
      const box2: Para[] = [
        [{ text: "Bill to", bold: true }],
        [{ text: clean(data.centerName) || DASH, bold: true }],
      ];
      if (clean(data.centerAddress)) {
        box2.push([{ text: clean(data.centerAddress), bold: true }]);
      }

      // Box 3 — Bill No / Date of Pickup / Place / Payment
      const box3: Para[] = [
        [{ text: `Bill No- ${clean(data.billNo) || DASH}` }],
        [{ text: `Date Of Pickup : ${fmtDate(data.pickupDate)}` }],
        [{ text: `Place : ${clean(data.place) || DASH}` }],
        [
          { text: "Payment Mode : " },
          { text: clean(data.paymentMode) || DASH, bold: true },
        ],
      ];
      if (clean(data.paymentNote)) {
        box3.push([{ text: clean(data.paymentNote), size: 7.5 }]);
      }

      const boxH = Math.max(
        boxHeight(box1, BOX1_W),
        boxHeight(box2, BOX2_W),
        boxHeight(box3, BOX3_W),
        60,
      );

      drawBox(box1, LEFT, boxTop, BOX1_W, boxH);
      drawBox(box2, LEFT + BOX1_W, boxTop, BOX2_W, boxH);
      drawBox(box3, LEFT + BOX1_W + BOX2_W, boxTop, BOX3_W, boxH);

      // ═══════════════════════════════════════════════════════════════
      // ITEMS TABLE
      // ═══════════════════════════════════════════════════════════════
      let ty = boxTop + boxH + 12;

      const SN_W = 36;
      const AMT_W = 100;
      const DESC_W = CONTENT_W - SN_W - AMT_W;
      const ROW_PAD = 4;
      const HEADER_H = 20;
      const TOTAL_H = 22;
      const MIN_BODY_H = 170;

      const items = data.items.length
        ? data.items
        : [{ description: invoiceChargeLabel(data.kind), amount: 0 }];
      const total = items.reduce((s, it) => s + (Number(it.amount) || 0), 0);

      // Row heights
      doc.font("Helvetica").fontSize(FS + 0.5);
      const rowHeights = items.map((it) =>
        Math.max(
          16,
          doc.heightOfString(it.description, { width: DESC_W - ROW_PAD * 2 }) +
            ROW_PAD * 2,
        ),
      );
      const rowsH = rowHeights.reduce((a, b) => a + b, 0);
      const bodyH = Math.max(MIN_BODY_H, rowsH + 10);

      // Keep the table + total on a single page
      if (ty + HEADER_H + bodyH + TOTAL_H > bottomLimit()) {
        newPage();
        ty = doc.y;
      }

      // Outer frame (header + body)
      doc
        .lineWidth(0.7)
        .strokeColor(BORDER)
        .rect(LEFT, ty, CONTENT_W, HEADER_H + bodyH)
        .stroke();
      // Header
      doc
        .font("Helvetica-Bold")
        .fontSize(FS + 0.5)
        .fillColor("#000000")
        .text("S.N", LEFT + ROW_PAD, ty + 6, {
          width: SN_W - ROW_PAD,
          lineBreak: false,
        })
        .text("Description", LEFT + SN_W + ROW_PAD, ty + 6, {
          width: DESC_W - ROW_PAD * 2,
          lineBreak: false,
        })
        .text("Amount (Rs.)", LEFT + SN_W + DESC_W, ty + 6, {
          width: AMT_W - ROW_PAD,
          align: "right",
          lineBreak: false,
        });
      doc
        .moveTo(LEFT, ty + HEADER_H)
        .lineTo(RIGHT, ty + HEADER_H)
        .stroke();

      // Rows
      let ry = ty + HEADER_H + 4;
      items.forEach((it, i) => {
        doc
          .font("Helvetica")
          .fontSize(FS + 0.5)
          .text(String(i + 1), LEFT + ROW_PAD, ry + ROW_PAD, {
            width: SN_W - ROW_PAD,
            lineBreak: false,
          })
          .text(it.description, LEFT + SN_W + ROW_PAD, ry + ROW_PAD, {
            width: DESC_W - ROW_PAD * 2,
          })
          .text(fmtAmount(Number(it.amount) || 0), LEFT + SN_W + DESC_W, ry + ROW_PAD, {
            width: AMT_W - ROW_PAD,
            align: "right",
            lineBreak: false,
          });
        ry += rowHeights[i];
      });

      // Total row
      const totalY = ty + HEADER_H + bodyH;
      doc
        .lineWidth(0.7)
        .strokeColor(BORDER)
        .rect(LEFT, totalY, CONTENT_W, TOTAL_H)
        .stroke();
      doc
        .font("Helvetica-Bold")
        .fontSize(FS + 1)
        .text("Total", LEFT + SN_W + ROW_PAD, totalY + 6, {
          width: DESC_W - ROW_PAD * 2,
          lineBreak: false,
        })
        .text(fmtAmount(total), LEFT + SN_W + DESC_W, totalY + 6, {
          width: AMT_W - ROW_PAD,
          align: "right",
          lineBreak: false,
        });

      // ═══════════════════════════════════════════════════════════════
      // BOTTOM BOXES — Bank Details + terms | Certification + signatory
      // ═══════════════════════════════════════════════════════════════
      const BOT_L_W = 250;
      const BOT_R_W = CONTENT_W - BOT_L_W;
      const termsGap = 6;

      doc.font("Helvetica-Bold").fontSize(FS);
      const bankLines: Para[] = [
        [{ text: "Bank Details", bold: true }],
        [{ text: `NAME OF THE BANK - ${BANK_DETAILS.bankName}` }],
        [{ text: `A/C NO - ${BANK_DETAILS.accountNo}` }],
        [{ text: `IFSC CODE - ${BANK_DETAILS.ifsc}` }],
      ];
      const termParas: Para[] = TERMS.map((t) => [{ text: t }]);

      const leftInnerW = BOT_L_W - PAD * 2;
      let leftH = PAD * 2;
      bankLines.forEach((p, i) => {
        leftH += measurePara(p, leftInnerW) + (i < bankLines.length - 1 ? 2 : 0);
      });
      leftH += 12;
      termParas.forEach((p) => {
        leftH += measurePara(p, leftInnerW) + termsGap;
      });

      const rightInnerW = BOT_R_W - PAD * 2;
      doc.font("Helvetica").fontSize(FS);
      const certH = doc.heightOfString(CERTIFICATION, { width: rightInnerW });
      const sigBlockH =
        12 + 12 + (hasSeal() ? SEAL_HEIGHT + 4 : 40) + 12; // "FOR AND ON BEHALF" + name + seal + "AUTHORIZED SIGNATORY"
      const rightH = PAD * 2 + certH + 10 + sigBlockH;

      const botH = Math.max(leftH, rightH);
      let by = totalY + TOTAL_H + 14;
      if (by + botH > bottomLimit()) {
        newPage();
        by = doc.y;
      }

      // Left box
      doc.lineWidth(0.7).strokeColor(BORDER).rect(LEFT, by, BOT_L_W, botH).stroke();
      let ly = by + PAD;
      bankLines.forEach((p) => {
        drawPara(p, LEFT + PAD, ly, leftInnerW);
        ly += measurePara(p, leftInnerW) + 2;
      });
      ly += 12;
      termParas.forEach((p) => {
        drawPara(p, LEFT + PAD, ly, leftInnerW);
        ly += measurePara(p, leftInnerW) + termsGap;
      });

      // Right box
      const rx = LEFT + BOT_L_W;
      doc.lineWidth(0.7).strokeColor(BORDER).rect(rx, by, BOT_R_W, botH).stroke();
      doc
        .font("Helvetica")
        .fontSize(FS)
        .fillColor("#000000")
        .text(CERTIFICATION, rx + PAD, by + PAD, { width: rightInnerW });

      // Signatory block pinned to the bottom of the right box
      const sigTop = by + botH - sigBlockH - PAD + 4;
      doc
        .font("Helvetica")
        .fontSize(FS)
        .text("FOR AND ON BEHALF OF", rx + PAD, sigTop, {
          width: rightInnerW,
          lineBreak: false,
        });
      doc
        .font("Helvetica-Bold")
        .fontSize(FS + 1)
        .text("Matrata Pvt Ltd", rx + PAD, sigTop + 12, {
          width: rightInnerW,
          lineBreak: false,
        });
      if (hasSeal()) {
        try {
          doc.image(SEAL_PATH, rx + PAD + 4, sigTop + 24, {
            width: SEAL_WIDTH,
            height: SEAL_HEIGHT,
          });
        } catch {
          // a seal problem must never break the invoice
        }
      }
      doc
        .font("Helvetica")
        .fontSize(FS)
        .fillColor("#000000")
        .text(
          "AUTHORIZED SIGNATORY",
          rx + PAD,
          sigTop + 24 + (hasSeal() ? SEAL_HEIGHT + 4 : 40),
          { width: rightInnerW, lineBreak: false },
        );

      drawFooter();
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}