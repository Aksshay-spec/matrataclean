// server/modules/requestDocument/utils/generateDonorDocumentPdf.ts
// Requires: npm install pdfkit && npm install --save-dev @types/pdfkit
import PDFDocument from "pdfkit";
import fs from "fs";
import path from "path";

// ─────────────────────────────────────────────────────────────────────────
// Fixed ART Bank identity — same on every generated document. Pull from
// env vars so it can be changed without a code deploy.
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

// Parrot / forest green used for the "MATRATA ART BANK" title in the
// letterhead. Dark navy is the footer band colour.
const BRAND_GREEN = "#1e6b3a";
const FOOTER_BG = "#0f2a3f";
// const BRAND_COLOR = BRAND_GREEN; // kept for backwards compat

// Path to the round MATRATA logo used in the letterhead. Drop the logo
// file at this path (see accompanying asset) or override via env var.
const LOGO_PATH =
  process.env.ART_BANK_LOGO_PATH ||
  path.resolve(process.cwd(), "public", "matrata-logo.jpeg");

// Authorised-signatory seal + signature (transparent PNG). Drop the image at
// this path (public/matrata-seal.png) or override via env var. If the file is
// missing the PDF is still generated, just without the seal.
const SEAL_PATH =
  process.env.ART_BANK_SEAL_PATH ||
  path.resolve(process.cwd(), "public", "matrata-seal.png");

// Seal height in points — the SAME size is used on every page of this
// document (width follows the image's aspect ratio, 360x517). Change this
// one value (or the env var) to make every seal bigger / smaller.
const SEAL_HEIGHT = Number(process.env.ART_BANK_SEAL_HEIGHT || 200);
const SEAL_ASPECT = 360 / 517;
const SEAL_WIDTH = SEAL_HEIGHT * SEAL_ASPECT;

// Watermark tuning — size (in points) of the centered background logo,
// and how faint it should be so it doesn't fight with the page content.
const WATERMARK_SIZE = Number(process.env.ART_BANK_WATERMARK_SIZE || 320);
const WATERMARK_OPACITY = Number(
  process.env.ART_BANK_WATERMARK_OPACITY || 0.07,
);

// ─────────────────────────────────────────────────────────────────────────
// Per-document branding. Passed when the request was approved under a Bank:
// the bank's name / colours / logo / signature / stamp replace Matrata's.
// Omit it (or pass null) to get the default Matrata document.
// ─────────────────────────────────────────────────────────────────────────
export interface PdfBranding {
  bankName: string;
  headerColor: string;
  footerColor: string;
  phone: string;
  email: string;
  address: string;
  logo: Buffer | null;
  signature: Buffer | null;
  stamp: Buffer | null;
}

// ─────────────────────────────────────────────────────────────────────────
// Shape of the data this generator needs. `donor` fields come straight off
// the Prisma `Donor` model (+ its `medicalDetails` relation). Everything is
// optional because a donor record may not have every field filled in yet —
// the PDF renders blank / an em-dash for anything missing rather than
// crashing.
// ─────────────────────────────────────────────────────────────────────────
export interface DonorMedicalForPdf {
  bloodGroup?: string | null;
  hivStatus?: string | null;
  hbsAgStatus?: string | null;
  hcvStatus?: string | null;
  vdrlStatus?: string | null;
  pulse?: number | null;
  bloodPressure?: string | null;
  temperature?: number | null;
  hemoglobin?: string | null;
  medicalHistory?: string | null;
  familyMedicalHistory?: string | null;

  // Form-M1 medical questionnaire (history items 17-21)
  childAbnormalityHistory?: string | null;
  bloodTransfusionHistory?: string | null;
  substanceAbuseHistory?: string | null;
  geneticAbnormalityHistory?: string | null;

  // Form-M1 "Investigations" (items 22-33) — "report attached" checkboxes
  totalRBCCountDone?: boolean | null;
  totalWBCCountDone?: boolean | null;
  differentialWBCCountDone?: boolean | null;
  plateletCountDone?: boolean | null;
  peripheralSmearDone?: boolean | null;
  randomBloodSugarDone?: boolean | null;
  bloodUreaDone?: boolean | null;
  serumCreatinineDone?: boolean | null;
  sgptDone?: boolean | null;
  urineExaminationDone?: boolean | null;
  hemoglobinA2ThalassemiaDone?: boolean | null;
  stdTestDone?: boolean | null;
  otherSpecificTestsDone?: boolean | null;

  // Form-M1 "Detailed Physical Examination" (items 42-44 + Other Systems)
  respiratorySystemDone?: boolean | null;
  cardiovascularSystemDone?: boolean | null;
  perAbdominalExaminationDone?: boolean | null;
  otherSystemExaminationDone?: boolean | null;
}

export interface DonorForPdf {
  displayCode: string;
  fullName: string;
  aadhaarNumber: string;
  spouseName?: string | null;
  dateOfBirth?: Date | string | null;
  maritalStatus?: string | null;
  religion?: string | null;
  qualification?: string | null;
  occupation?: string | null;
  monthlyIncome?: number | null;
  mobileNumber?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;

  // Physical characteristics
  height?: string | null;
  weight?: string | null;
  bodyBuilt?: string | null;
  hairColour?: string | null;
  eyeColour?: string | null;
  skinTone?: string | null;
  numberOfChildren?: string | null;

  // Clinic / recruitment context for this specific document request.
  doctorName?: string | null;
  counsellorName?: string | null;
  clinicName?: string | null;
  clinicAddress?: string | null;
  clinicRegistrationNo?: string | null;
  consultationDate?: Date | string | null;
  recruitmentDate?: Date | string | null;
  supplyDate?: Date | string | null;
  formFiledBy?: string | null;

  // Form-M1 "Basic Information" fields
  placeOfBirth?: string | null;
  spouseEducation?: string | null;
  spouseOccupation?: string | null;

  // Form-M1 "History" — obstetric & reproductive history
  numberOfDeliveries?: number | null;
  numberOfAbortions?: number | null;
  menstrualHistory?: string | null;
  contraceptiveHistory?: string | null;

  // Form-14A fields
  recruiterName?: string | null;
  artClinicRegistrationNo?: string | null;
  receiptNumber?: string | null;

  medicalDetails?: DonorMedicalForPdf | null;
}

// ─────────────────────────────────────────────────────────────────────────
// Small formatting helpers
// ─────────────────────────────────────────────────────────────────────────
const DASH = "\u2014";

function fmt(value?: string | number | null): string {
  if (value === null || value === undefined) return DASH;
  const str = String(value).trim();
  return str.length ? str : DASH;
}

function blankIfMissing(value?: string | number | null): string {
  if (value === null || value === undefined) return "";
  const str = String(value).trim();
  return str;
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
  return `${age} yr`;
}

function attached(isDone?: boolean | null): string {
  return isDone ? "Report Attached" : "";
}

// ─────────────────────────────────────────────────────────────────────────
// PDF generation
// ─────────────────────────────────────────────────────────────────────────
export function generateDonorDocumentPdf(
  donor: DonorForPdf,
  branding?: PdfBranding | null,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      // Larger top/bottom margins so letterhead & footer band never
      // collide with page content.
      const doc = new PDFDocument({
        size: "A4",
        margins: { top: 110, bottom: 70, left: 40, right: 40 },
        bufferPages: true,
      });
      const chunks: Buffer[] = [];
      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const med = donor.medicalDetails || {};
      const PAGE_W = doc.page.width;
      const LEFT = doc.page.margins.left;
      const RIGHT = PAGE_W - doc.page.margins.right;
      const CONTENT_W = RIGHT - LEFT;
      const FOOTER_H = 44;

      // Bank-approved documents use the bank's identity; everything else
      // keeps Matrata's defaults. Registration / CIN / PAN are Matrata's own
      // and are not stored for banks, so they are left blank for a bank.
      const ART = branding
        ? {
            name: branding.bankName,
            unitLabel: "",
            regNo: "",
            cinNo: "",
            panNo: "",
            phone: branding.phone,
            address: branding.address,
            email: branding.email,
          }
        : ART_BANK;
      const HEADER_COLOR = branding ? branding.headerColor : BRAND_GREEN;
      const FOOTER_COLOR = branding ? branding.footerColor : FOOTER_BG;

      let logoAvailable: boolean | null = null;
      function hasLogo(): boolean {
        if (branding) return !!branding.logo;
        if (logoAvailable === null) {
          try {
            logoAvailable = fs.existsSync(LOGO_PATH);
          } catch {
            logoAvailable = false;
          }
        }
        return logoAvailable;
      }

      // Draws the logo inside a size x size box at (x, y). The bank's stamp can
      // have any aspect ratio, so it is fitted + centered; Matrata's logo is
      // drawn exactly as before.
      function drawLogoImage(x: number, y: number, size: number) {
        if (branding?.logo) {
          doc.image(branding.logo, x, y, {
            fit: [size, size],
            align: "center",
            valign: "center",
          });
        } else {
          doc.image(LOGO_PATH, x, y, { width: size, height: size });
        }
      }

      // ── Faint, centered logo watermark ───────────────────────────────
      function drawWatermark() {
        if (!hasLogo()) return;
        const size = WATERMARK_SIZE;
        const x = (PAGE_W - size) / 2;
        const y = (doc.page.height - size) / 2;
        doc.save();
        doc.opacity(WATERMARK_OPACITY);
        drawLogoImage(x, y, size);
        doc.opacity(1);
        doc.restore();
        doc.fillColor("#000000");
      }

      // ── Letterhead: logo (with MATRATA + Reg. No. stacked beneath) on
      //    the left; on the right, "MATRATA ART BANK" in parrot green
      //    with "(Unit of Matrata Pvt. Ltd.)" centered underneath and a
      //    CIN | PAN | phone line below that. Bottom hairline separator.
      // ────────────────────────────────────────────────────────────────
      function drawLetterhead() {
        const top = 18; // draw above the top margin so page content isn't shifted
        const logoSize = 46;
        const logoX = LEFT;
        const logoY = top;

        if (hasLogo()) {
          drawLogoImage(logoX, logoY, logoSize);
        }

        // "MATRATA" + Reg. No. block directly under the logo
        // Registration number block under logo
        const underLogoY = logoY + logoSize + 1;

        if (ART.regNo) {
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
            .text(ART.regNo, logoX - 6, underLogoY + 8, {
              width: logoSize + 24,
              align: "center",
              lineBreak: false,
            });
        }

        // Right-hand text block
        // const textX = LEFT + logoSize + 18;
        // const textW = RIGHT - textX;

        // Main Heading - perfectly centered
        // Main heading with two colors on same line
        const headingY = logoY;
        const subHeadingY = headingY + 28;

        if (branding) {
          // Bank name, single colour (the bank's theme colour), shrunk to fit
          // between the logo and the right margin if it is long.
          const bankHeading = branding.bankName.toUpperCase();
          const maxW = CONTENT_W - 2 * 60;
          let size = 26.28;
          doc.font("Helvetica-Bold").fontSize(size);
          while (size > 12 && doc.widthOfString(bankHeading) > maxW) {
            size -= 1;
            doc.fontSize(size);
          }
          const w = doc.widthOfString(bankHeading);
          doc
            .fillColor(HEADER_COLOR)
            .text(bankHeading, (PAGE_W - w) / 2, headingY + (26.28 - size) / 2, {
              lineBreak: false,
            });
        } else {
          const headingText = "MATRATA ART BANK";

          doc.font("Helvetica-Bold").fontSize(26.28);

          const totalWidth = doc.widthOfString(headingText);
          const startX = (PAGE_W - totalWidth) / 2;

          doc.fillColor(HEADER_COLOR).text("MATRATA", startX, headingY, {
            lineBreak: false,
          });

          const matrataWidth = doc.widthOfString("MATRATA");

          doc
            .fillColor("#000000")
            .text(" ART BANK", startX + matrataWidth, headingY, {
              lineBreak: false,
            });
        }

        // "(Unit of Matrata Pvt. Ltd.)" — centered on the SAME axis as the
        // heading (full page width), not the right-hand text block.
        if (ART.unitLabel) {
          doc.font("Helvetica").fontSize(11.26);
          const subWidth = doc.widthOfString(ART.unitLabel);
          doc
            .fillColor("#1a1a1a")
            .text(ART.unitLabel, (PAGE_W - subWidth) / 2, subHeadingY, {
              lineBreak: false,
            });
        }

        // CIN | PAN | phone line — also centered on the full page width.
        // A bank only shows its phone number.
        const cinLine = branding
          ? ART.phone
            ? `Ph: ${ART.phone}`
            : ""
          : `CIN NO.: ${ART.cinNo}   |   PAN NO.: ${ART.panNo}   |   ${ART.phone}`;
        if (cinLine) {
          doc.font("Helvetica-Bold").fontSize(8.01);
          const cinWidth = doc.widthOfString(cinLine);
          doc
            .fillColor("#222222")
            .text(cinLine, (PAGE_W - cinWidth) / 2, subHeadingY + 18, {
              lineBreak: false,
            });
        }

        // Hairline separator across the full page width
        const lineY = subHeadingY + 34;
        doc
          .moveTo(LEFT - 10, lineY)
          .lineTo(RIGHT + 10, lineY)
          .strokeColor(branding ? HEADER_COLOR : "#1a1a1a")
          .lineWidth(0.8)
          .stroke();

        // Reset cursor for body content
        doc.y = doc.page.margins.top;
        doc.x = LEFT;
        doc.fillColor("#000000");
      }

      // ── Footer: dark navy band with address + Gmail centered ────────
      // ── Footer: dark navy band with curved white swoosh ribbons on the
      //    top-right (matches Matrata letterhead) + centered address & email.
      // ────────────────────────────────────────────────────────────────
      function drawFooter() {
        const originalBottom = doc.page.margins.bottom;
        const y = doc.page.height - FOOTER_H;

        doc.page.margins.bottom = 0;

        // ── Solid navy footer band ─────────────────────────────────────
        doc.rect(0, y, PAGE_W, FOOTER_H).fill(FOOTER_COLOR);

        // ── Centered address ──────────────────────────────────────────
        if (ART.address) {
          doc
            .font("Helvetica")
            .fontSize(8.89)
            .fillColor("#ffffff")
            .text(`Add: ${ART.address}`, LEFT, y + 12, {
              width: CONTENT_W,
              align: "center",
            });
        }

        // ── Centered email ────────────────────────────────────────────
        if (ART.email) {
          doc
            .font("Helvetica")
            .fontSize(8.89)
            .fillColor("#ffffff")
            .text(`Gmail ID: ${ART.email}`, LEFT, y + 26, {
              width: CONTENT_W,
              align: "center",
            });
        }

        // Restore original page settings
        doc.page.margins.bottom = originalBottom;
        doc.fillColor("#000000");
      }

      function newPage() {
        doc.addPage();
        drawWatermark();
        drawLetterhead();
      }

      function pageBottomLimit(): number {
        return doc.page.height - doc.page.margins.bottom - FOOTER_H - 6;
      }

      function ensureSpace(neededHeight: number) {
        if (doc.y + neededHeight > pageBottomLimit()) {
          drawFooter();
          newPage();
        }
      }

      // ── Seal helpers ─────────────────────────────────────────────────
      let sealAvailable: boolean | null = null;
      function hasSeal(): boolean {
        if (branding) return !!(branding.signature || branding.stamp);
        if (sealAvailable === null) {
          try {
            sealAvailable = fs.existsSync(SEAL_PATH);
          } catch {
            sealAvailable = false;
          }
        }
        return sealAvailable;
      }

      // Draws the seal with its top-left corner at (x, y) WITHOUT moving the
      // text cursor. Never throws — a seal problem must not break the PDF.
      function placeSeal(x: number, y: number) {
        if (!hasSeal()) return;
        const savedX = doc.x;
        const savedY = doc.y;
        try {
          if (branding) {
            // Bank seal block: signature on top, stamp underneath, both
            // fitted inside the same box Matrata's seal occupies so the page
            // layout is identical.
            const both = !!(branding.signature && branding.stamp);
            const sigH = both ? SEAL_HEIGHT * 0.42 : SEAL_HEIGHT;
            const stampH = both ? SEAL_HEIGHT * 0.55 : SEAL_HEIGHT;
            if (branding.signature) {
              doc.image(branding.signature, x, y, {
                fit: [SEAL_WIDTH, sigH],
                align: "center",
                valign: "center",
              });
            }
            if (branding.stamp) {
              doc.image(
                branding.stamp,
                x,
                both ? y + SEAL_HEIGHT * 0.45 : y,
                {
                  fit: [SEAL_WIDTH, stampH],
                  align: "center",
                  valign: "center",
                },
              );
            }
          } else {
            doc.image(SEAL_PATH, x, y, {
              width: SEAL_WIDTH,
              height: SEAL_HEIGHT,
            });
          }
        } catch {
          // ignore
        }
        doc.x = savedX;
        doc.y = savedY;
      }

      // Reserves a block in the text flow for the seal: leaves `gapRows`
      // blank lines, draws the seal at x, then moves the cursor below it so
      // the next text line sits right under the seal. If there is no seal
      // image, falls back to `fallbackRows` blank lines (the old spacing).
      // `followingHeight` is how much content comes after the seal, so a
      // page break happens BEFORE the seal rather than in the middle of the
      // signature block.
      function sealBlock(
        x: number,
        gapRows: number,
        fallbackRows: number,
        followingHeight: number,
      ) {
        if (!hasSeal()) {
          if (fallbackRows > 0) doc.moveDown(fallbackRows);
          return;
        }
        const hardBottom = doc.page.height - doc.page.margins.bottom;
        const gap = gapRows * doc.currentLineHeight(true);
        if (doc.y + gap + SEAL_HEIGHT + followingHeight > hardBottom) {
          drawFooter();
          newPage();
        } else if (gap > 0) {
          doc.y += gap;
        }
        placeSeal(x, doc.y + 2);
        doc.y += SEAL_HEIGHT + 8;
        doc.x = LEFT;
      }

      function sectionTitle(text: string) {
        doc.moveDown(0.5);
        doc
          .fontSize(11.26)
          .font("Helvetica-Bold")
          .text(text, { align: "center", underline: true });
        doc.moveDown(0.75);
        doc.font("Helvetica").fontSize(9.91);
      }

      function field(
        label: string,
        value: string,
        _opts: { bold?: boolean } = {},
      ) {
        doc.font("Helvetica-Bold").text(`${label}: `, { continued: true });
        // Values are data pulled from the database, so they are always
        // rendered bold (regardless of _opts, kept for call-site compat).
        doc.font("Helvetica-Bold").text(value);
      }

      // Renders one logical line/paragraph made of mixed bold/regular runs
      // — used to bold just the database-sourced pieces of a sentence
      // while keeping the surrounding template wording regular weight.
      function richText(
        parts: Array<{ text: string; bold?: boolean }>,
        opts: PDFKit.Mixins.TextOptions = {},
      ) {
        parts.forEach((part, i) => {
          const isLast = i === parts.length - 1;
          const callOpts =
            i === 0 ? { ...opts, continued: !isLast } : { continued: !isLast };
          doc
            .font(part.bold ? "Helvetica-Bold" : "Helvetica")
            .text(part.text, callOpts);
        });
      }

      const age = calcAge(donor.dateOfBirth);
      const spousePrefix =
        donor.maritalStatus?.toLowerCase() === "married" ? "W/O" : "D/O";

      // ═══════════════════════════════════════════════════════════════
      // PAGE 1 — Form 13
      // ═══════════════════════════════════════════════════════════════
      drawWatermark();
      drawLetterhead();

      doc
        .fontSize(10.36)
        .font("Helvetica-Bold")
        .text("Form 13", { align: "center" });
      doc
        .fontSize(8.44)
        .font("Helvetica")
        .text("[See rule 13 (f) (viii)]", { align: "center" });
      doc
        .fontSize(10.81)
        .font("Helvetica-Bold")
        .text("Consent Form for the Donor of Oocytes", { align: "center" });
      doc.moveDown(1);

      doc.fontSize(9.91).font("Helvetica");
      richText(
        [
          { text: "I, Mrs " },
          { text: fmt(donor.fullName), bold: true },
          { text: ` ${spousePrefix} ` },
          { text: fmt(donor.spouseName), bold: true },
          { text: ", " },
          {
            text: `${fmt(donor.address)}, ${fmt(donor.city)} ${fmt(donor.state)}`,
            bold: true,
          },
          { text: ". Mobile - " },
          { text: fmt(donor.mobileNumber), bold: true },
          { text: "   Aadhar number : " },
          { text: fmt(donor.aadhaarNumber), bold: true },
        ],
        { align: "justify" },
      );
      doc.moveDown(0.75);
      doc
        .font("Helvetica")
        .text(
          "Willingly consent to donate my oocyte to couple/individual who are unable to have a child by " +
            "other means. At this stage and to the best of my knowledge I am free of any infectious diseases " +
            "or genetic disorders.",
          { align: "justify" },
        );
      doc.moveDown(0.75);
      richText(
        [
          { text: "I have had a full discussion with Dr " },
          { text: fmt(donor.doctorName), bold: true },
          { text: ", " },
          { text: fmt(donor.clinicName), bold: true },
          { text: ` ${fmt(donor.clinicAddress)} on `, bold: true },
          { text: fmtDate(donor.consultationDate), bold: true },
        ],
        { align: "justify" },
      );
      doc.moveDown(0.75);
      richText(
        [
          { text: "I have been counselled by " },
          { text: fmt(donor.counsellorName), bold: true },
          { text: ", " },
          { text: fmt(donor.clinicName), bold: true },
          { text: ` ${fmt(donor.clinicAddress)} on `, bold: true },
          { text: fmtDate(donor.consultationDate), bold: true },
        ],
        { align: "justify" },
      );
      doc.moveDown(0.75);
      doc
        .font("Helvetica")
        .text(
          "(I understand that there will be no direct or indirect contact between me and the recipient, and " +
            "my personal identity will not be disclosed to the recipient or to the child born through the use " +
            "of my gamete: If applicable) I understand that I shall have no rights whatsoever on the resulting " +
            "offspring and vice versa.",
          { align: "justify" },
        );
      doc.moveDown(0.75);
      doc.text("I understand that the method of treatment may include:", {
        align: "justify",
      });
      doc.moveDown(0.3);
      doc.text("1. Stimulating my ovaries for multi follicular development.", {
        indent: 15,
      });
      doc.text(
        "2. The recovery of one or more of my eggs under ultrasound-guidance or by laparoscopy under sedation or general anaesthesia.",
        { indent: 15, align: "justify" },
      );
      doc.text(
        "3. The fertilization of my oocytes with recipient's husband's or donor sperm and transferring the resulting embryo into the recipient.",
        { indent: 15, align: "justify" },
      );
      doc.moveDown(0.75);
      // Donor declaration text
      doc.text(
        "I understand and accept that the drugs that are used to stimulate the ovaries to raise oocytes " +
          "have temporary side effects like nausea, headaches and abdominal bloating. Only in a small " +
          "proportion of cases, a condition called ovarian hyperstimulation occurs where there is an " +
          "exaggerated ovarian response. Such cases can be identified ahead of time but only to a limited " +
          "extent. Further, at times the ovarian response is poor or absent in spite of using a high dose of " +
          "drugs. Under these circumstances, the treatment cycle will be cancelled.",
        { align: "justify" },
      );

      doc.moveDown(1.25);

      // Donor name
      doc.font("Helvetica-Bold").text(`Mrs./Ms ${fmt(donor.fullName)}`);

      // Signature line below donor name
      doc.moveDown(2.25);
      doc
        .font("Helvetica")
        .text("signature.....................................................");

      // Space after signature
      doc.moveDown(1);

      field(
        "Address",
        `${fmt(donor.address)}, ${fmt(donor.city)} ${fmt(donor.state)}`,
      );

      drawFooter();

      // ═══════════════════════════════════════════════════════════════
      // PAGE 2 — Endorsement by the ART clinic
      // ═══════════════════════════════════════════════════════════════
      newPage();
      sectionTitle("Endorsement by the ART clinic");

      richText(
        [
          { text: "I / We have personally explained to " },
          { text: fmt(donor.fullName), bold: true },
          { text: ` ${spousePrefix.toLowerCase()} ` },
          { text: `${fmt(donor.spouseName)} `, bold: true },
          {
            text:
              "the details and implications of her signing this consent / approval " +
              "form, and made sure to the extent humanly possible that she understands these details and " +
              "implications.",
          },
        ],
        { align: "justify" },
      );

      doc.moveDown(1);

      richText(
        [
          {
            text: "Name, address and signature of the Witness from the clinic - ",
          },
          { text: `${fmt(donor.clinicName)} `, bold: true },
          { text: fmt(donor.clinicAddress), bold: true },
        ],
        { align: "justify" },
      );

      doc.moveDown(5);

      doc
        .font("Helvetica")
        .text(
          "Doctor Sign .....................................................",
        );

      doc.moveDown(1.5);

      field("Doctor Name", fmt(donor.doctorName));

      doc.moveDown(4);

      // ================================================================
      // ART CLINIC DETAILS
      // KEY = BOLD
      // DB VALUE = NORMAL
      // ================================================================

      doc.font("Helvetica-Bold").text("ART Clinic Name: ", { continued: true });

      doc.font("Helvetica").text(fmt(donor.clinicName));

      doc
        .font("Helvetica-Bold")
        .text("ART Clinic Address: ", { continued: true });

      doc.font("Helvetica").text(fmt(donor.clinicAddress));

      

      // ================================================================
      // ART BANK DETAILS
      // KEY = BOLD
      // VALUE = NORMAL
      // ================================================================

      doc.moveDown(4);
      doc.font("Helvetica-Bold").text("ART Bank Name: ", { continued: true });

      doc.font("Helvetica").text(ART.name);

      doc
        .font("Helvetica-Bold")
        .text("ART Bank Address: ", { continued: true });

      doc.font("Helvetica").text(ART.address);

      doc.moveDown(1);

      // ================================================================
      // DATE
      // KEY = BOLD
      // VALUE = NORMAL
      // ================================================================

      doc.font("Helvetica-Bold").text("Date: ", { continued: true });

      doc.font("Helvetica").text(fmtDate(donor.supplyDate));

      // Seal at the end of page 2, centred, just after the date.
      placeSeal((PAGE_W - SEAL_WIDTH) / 2, doc.y + 10);

      drawFooter();

      // ═══════════════════════════════════════════════════════════════
      // PAGE 3 — Form-M1 summary
      // ═══════════════════════════════════════════════════════════════
      newPage();

      doc.fontSize(10.36).text("DONOR PROFILE/ SUMMARY", {
        align: "center",
        underline: true,
      });

      doc.moveDown(1);

      doc.fontSize(9.91).font("Helvetica");

      doc.font("Helvetica-Bold").text("Donor ID: ", { continued: true });

      doc.font("Helvetica").text(fmt(donor.displayCode));

      doc.moveDown(0.3);

      field("Name", fmt(donor.fullName), { bold: true });

      doc.moveDown(0.6);

      const summaryRows: [string, string][] = [
        ["Age", age],
        ["Height", fmt(donor.height)],
        ["Weight", fmt(donor.weight)],
        ["Blood Group", fmt(med.bloodGroup)],
        ["Built", fmt(donor.bodyBuilt)],
        ["Marital status", fmt(donor.maritalStatus)],
        ["Children", fmt(donor.numberOfChildren)],
        ["Hair Colour", fmt(donor.hairColour)],
        ["Colour of Eye", fmt(donor.eyeColour)],
        ["Skin Tone", fmt(donor.skinTone)],
        ["Religion", fmt(donor.religion)],
        ["Qualification", fmt(donor.qualification)],
        ["HIV", fmt(med.hivStatus)],
        ["HbsAg", fmt(med.hbsAgStatus)],
        ["HCV", fmt(med.hcvStatus)],
        ["VDRL", fmt(med.vdrlStatus)],
      ];

      for (const [label, value] of summaryRows) {
        richText([
          { text: `\u2022 ${label} - `, bold: true },
          { text: value, bold: true },
        ]);
      }

      doc.moveDown(3.5);

      // Name and Signature of Person filing the form
      const sigTop = doc.y;
      doc.font("Helvetica-Bold").text("Name and Signature of");

      doc
        .font("Helvetica-Bold")
        .text("Person filing the form: ", { continued: true });

      doc.font("Helvetica").text(fmt(donor.formFiledBy));

      // Seal right beside this block (to its right). Its left edge starts a
      // little after the widest of the two text lines.
      if (hasSeal()) {
        const line1W = doc
          .font("Helvetica-Bold")
          .widthOfString("Name and Signature of");
        const line2W =
          doc.font("Helvetica-Bold").widthOfString("Person filing the form: ") +
          doc.font("Helvetica").widthOfString(fmt(donor.formFiledBy));
        const sealX = Math.min(
          LEFT + Math.max(line1W, line2W) + 30,
          RIGHT - SEAL_WIDTH,
        );
        placeSeal(sealX, sigTop - 30);
      }

      drawFooter();

      // ═══════════════════════════════════════════════════════════════
      // PAGE 4 — Acknowledgement
      // ═══════════════════════════════════════════════════════════════
      newPage();
      doc
        .fontSize(10.36)
        .font("Helvetica-Bold")
        .text("Acknowledgement", { align: "center", underline: true });
      doc.moveDown(1);
      doc.fontSize(9.91).font("Helvetica");

      doc.text("To,");
      doc.moveDown(0.3);
      doc.font("Helvetica-Bold").text(fmt(donor.clinicName));
      doc.font("Helvetica-Bold").text(fmt(donor.clinicAddress));
      doc.moveDown(1);

      doc
        .font("Helvetica")
        .text("We, ", { continued: true })
        .font("Helvetica-Bold")
        .text(`${ART.name}`, { continued: true })
        .font("Helvetica")
        .text(" (ART BANK) Having Registered Office at ", { continued: true })
        .font("Helvetica-Bold")
        .text(`${ART.address}`, { continued: true })
        .font("Helvetica")
        .text(". Our Registration no is ", { continued: true })
        .font("Helvetica-Bold")
        .text(`${ART.regNo}`, { continued: true })
        .font("Helvetica")
        .text(" Here by Confirm Details as Given Below.", {
          align: "justify",
        });
      doc.moveDown(0.75);
      richText(
        [
          { text: "Donor Code: " },
          { text: fmt(donor.displayCode), bold: true },
          { text: " screening done at " },
          { text: fmt(donor.clinicName), bold: true },
          { text: ", " },
          { text: fmt(donor.clinicAddress), bold: true },
        ],
        { align: "justify" },
      );
      doc.moveDown(0.5);
      field("Adhar Number of Donor", fmt(donor.aadhaarNumber));
      doc.moveDown(0.75);

      doc
        .font("Helvetica")
        .text("1. ", { continued: true })
        .font("Helvetica-Bold")
        .text("DECLARATION BY DONOR", { continued: true })
        .font("Helvetica")
        .text(
          ": Further on the basis of the information and legal declaration provided " +
            "by the donor as per Notification New Delhi, the 7th June, 2022 of MINISTRY OF HEALTH AND FAMILY " +
            "WELFARE (Department of Health Research) G.S.R. 419(E) — In exercise of the powers conferred by " +
            "section 42 of the Assisted Reproductive Technology (Regulation) Act, 2021 (42 of 2021) (FORM 13 " +
            "[See rule 13 (f) (viii)] Consent Form for the Donor of Oocytes) she had not made donation of her " +
            "egg any time in the past with any other clinic or Medical organization/Hospital in an Individual " +
            "capacity to any person or any other entity within or outside India and she will not donate egg " +
            "any time in the future with any other clinic or Medical organization/Hospital.",
          { align: "justify" },
        );

      doc.moveDown(0.5);

      doc
        .font("Helvetica")
        .text("2. ", { continued: true })
        .font("Helvetica-Bold")
        .text("DECLARATION BY ART BANK", { continued: true })
        .font("Helvetica")
        .text(
          ": In past, we have not supplied this donor code to any patient / IVF " +
            "clinic / Institute for pregnancy and research purpose and in future we will not supply it.",
          { align: "justify" },
        );

      doc.moveDown(0.5);

      doc
        .font("Helvetica")
        .text("3. In future ", { continued: true })
        .font("Helvetica-Bold")
        .text(`${ART.name}`, { continued: true })
        .font("Helvetica")
        .text(
          " (ART BANK) will be submitting the same data of this egg/oocyte " +
            "Donor on timely basis to the ICMR / Central government / Any other Body as may be authorized by " +
            "the Central government on time basis as required by the law for time being in force.",
          { align: "justify" },
        );

      doc.moveDown(0.5);

      doc.text(
        "4. FORM 13 will be filled by the ART clinic but a copy of the same has to be maintained by the ART " +
          "bank in case the donor was recruited and screened by the bank.",
        { align: "justify" },
      );

      // =====================================================
      // ART BANK SEAL & SIGNATURE SECTION
      // =====================================================

      // Seal image sits right above the "Seal of ART Bank" text. (Without
      // the image file, the old blank space for a physical stamp is kept.)
      sealBlock(LEFT, 0.3, 5, 100);

      field("Seal of ART Bank", "");

      // Space between seal and ART Bank name
      doc.moveDown(0.8);

      doc.font("Helvetica-Bold").text(ART.name);

      // More space above the authorised person's signature
      doc.moveDown(4);

      doc.font("Helvetica").text("Authorised Signatory");

      drawFooter();

      // ═══════════════════════════════════════════════════════════════
      // PAGE 5 — Form 14A
      // ═══════════════════════════════════════════════════════════════
      newPage();
      doc
        .fontSize(11)
        .font("Helvetica-Bold")
        .text("FORM 14A", { align: "center" });
      doc
        .fontSize(10)
        .font("Helvetica")
        .text("Under Rule 13(2) of the", { align: "center" });
      doc.text("Assisted Reproductive Technology Rules", { align: "center" });
      doc.moveDown(0.5);
      doc
        .fontSize(10.36)
        .font("Helvetica-Bold")
        .text("FOR OOCYTE DONOR", { align: "center", underline: true });

      doc.moveDown(0.75);

      doc.font("Helvetica").fontSize(9.35);

      doc.text(
        `Name of ART Bank No: ${ART.name}   Registration No: ${ART.regNo}`,
        { align: "center" },
      );

      doc.text(`Address: ${ART.address}`, { align: "center" });

      doc.moveDown(0.75);

      // AADHAR label bold, AADHAR number normal
      doc.font("Helvetica-Bold").text("AADHAR Of Donor: ", { continued: true });

      doc.font("Helvetica").text(fmt(donor.aadhaarNumber));

      doc.moveDown(0.75);

      // ═══════════════════════════════════════════════════════════════
      // TABLE ROWS
      // ═══════════════════════════════════════════════════════════════

      const tableRows: [string, string][] = [
        ["Name of the Donor", fmt(donor.fullName)],

        ["Donor ID", fmt(donor.displayCode)],

        ["Recruitment Date", fmtDate(donor.recruitmentDate)],

        [
          "Name of Person Recruiting",
          fmt(donor.recruiterName || donor.doctorName),
        ],

        ["Signature", ""],

        ["Supply Date", fmtDate(donor.supplyDate)],

        ["ART CLINIC", fmt(donor.clinicName)],

        [
          "Registration NO.",
          fmt(donor.artClinicRegistrationNo || donor.clinicRegistrationNo),
        ],

        ["Receipt Attached (RECEIPT no.)", fmt(donor.receiptNumber)],
      ];

      const colLabelW = 220;
      const CELL_PADDING_X = 5;
      const CELL_PADDING_Y = 6;
      const MIN_ROW_H = 22;

      let ty = doc.y;

      tableRows.forEach(([label, value], i) => {
        // Calculate available width for the value column
        const valueColW = CONTENT_W - colLabelW;
        const valueTextW = valueColW - CELL_PADDING_X * 2;

        // Calculate available width for the label column
        const labelTextW = colLabelW - CELL_PADDING_X * 2;

        // ============================================================
        // CALCULATE LABEL HEIGHT
        // LABEL = BOLD
        // ============================================================
        doc.fontSize(8.89).font("Helvetica-Bold");

        const labelH = doc.heightOfString(`${i + 1}. ${label}`, {
          width: labelTextW,
        });

        // ============================================================
        // CALCULATE VALUE HEIGHT
        // VALUE = NORMAL
        // ============================================================
        doc.font("Helvetica");

        const valueH = doc.heightOfString(value || "", {
          width: valueTextW,
        });

        // Use the larger height of label/value.
        // Short values will still use the normal 22px row height.
        // Long values will automatically make the row taller.
        const rowH = Math.max(
          MIN_ROW_H,
          labelH + CELL_PADDING_Y * 2,
          valueH + CELL_PADDING_Y * 2,
        );

        // ============================================================
        // DRAW BOTH CELLS
        // ============================================================
        doc
          .rect(LEFT, ty, colLabelW, rowH)
          .stroke()
          .rect(LEFT + colLabelW, ty, valueColW, rowH)
          .stroke();

        // ============================================================
        // LABEL
        // BOLD
        // ============================================================
        doc
          .fontSize(8.89)
          .font("Helvetica-Bold")
          .text(
            `${i + 1}. ${label}`,
            LEFT + CELL_PADDING_X,
            ty + CELL_PADDING_Y,
            {
              width: labelTextW,
            },
          );

        // ============================================================
        // VALUE
        // NORMAL / NOT BOLD
        // ============================================================
        doc
          .font("Helvetica")
          .text(
            value || "",
            LEFT + colLabelW + CELL_PADDING_X,
            ty + CELL_PADDING_Y,
            {
              width: valueTextW,
            },
          );

        // Move to the next row using the dynamic height
        ty += rowH;
      });

      doc.y = ty + 15;

      // Form 14A footer/signature section - left aligned
      doc.x = LEFT;
      doc
        .fontSize(9.34)
        .font("Helvetica")
        .text("AADHAR Of Donor is enclosed.", {
          width: CONTENT_W,
          align: "left",
        });

      // Seal image sits right above the "Seal of ART Bank" text. (Without
      // the image file, the old blank space for a physical stamp is kept.)
      sealBlock(LEFT, 0.3, 5, 90);

      doc.x = LEFT;
      doc.font("Helvetica-Bold").fontSize(9.34).text("Seal of ART Bank", {
        width: CONTENT_W,
        align: "left",
      });

      doc.x = LEFT;
      doc.font("Helvetica").text(ART.name, {
        width: CONTENT_W,
        align: "left",
      });

      // More space above Authorised Signatory
      doc.moveDown(3);

      doc.x = LEFT;
      doc.text("Authorised Signatory", {
        width: CONTENT_W,
        align: "left",
      });

      drawFooter();

      // ═══════════════════════════════════════════════════════════════
      // PAGE 6+ — Form-M1 full numbered form
      // ═══════════════════════════════════════════════════════════════
      newPage();
      doc
        .fontSize(10.36)
        .font("Helvetica-Bold")
        .text("Form-M1", { align: "center" });
      doc.fontSize(9.91).text("Information on Oocyte Donor", {
        align: "center",
        underline: true,
      });
      doc.moveDown(0.6);
      doc.fontSize(8.44).font("Helvetica");
      doc.text("Date of filling the form (Except Items - 16-26)");
      doc.text("Date of Filling items -");
      doc.moveDown(0.4);

      const LABEL_COL_W = 310;
      const VALUE_COL_W = CONTENT_W - LABEL_COL_W;
      const ROW_PAD = 5;
      const ROW_MIN_H = 16;

      function measureRowHeight(label: string, value: string): number {
        doc.font("Helvetica").fontSize(8.44);
        const labelH = doc.heightOfString(label, {
          width: LABEL_COL_W - ROW_PAD * 2,
        });
        // Values are database-sourced donor/medical data and are rendered
        // bold, so measure with the bold font to get an accurate height.
        doc.font("Helvetica-Bold").fontSize(8.44);
        const valueH = doc.heightOfString(value || " ", {
          width: VALUE_COL_W - ROW_PAD * 2,
        });
        return Math.max(labelH, valueH, ROW_MIN_H - ROW_PAD) + ROW_PAD * 2;
      }

      function tableRow(
        label: string,
        value?: string | null,
        opts: { bold?: boolean } = {},
      ) {
        const displayValue = blankIfMissing(value);
        const h = measureRowHeight(label, displayValue);
        ensureSpace(h);
        const y = doc.y;
        doc.rect(LEFT, y, LABEL_COL_W, h).stroke();
        doc.rect(LEFT + LABEL_COL_W, y, VALUE_COL_W, h).stroke();
        doc
          .font(opts.bold ? "Helvetica-Bold" : "Helvetica")
          .fontSize(8.44)
          .text(label, LEFT + ROW_PAD, y + ROW_PAD, {
            width: LABEL_COL_W - ROW_PAD * 2,
          });
        // Database-sourced value — rendered bold.
        doc
          .font("Helvetica")
          .fontSize(8.44)
          .text(displayValue, LEFT + LABEL_COL_W + ROW_PAD, y + ROW_PAD, {
            width: VALUE_COL_W - ROW_PAD * 2,
          });
        doc.y = y + h;
        doc.x = LEFT;
      }

      function tableSectionHeader(text: string) {
        const h = ROW_MIN_H;
        ensureSpace(h);
        const y = doc.y;
        doc.rect(LEFT, y, CONTENT_W, h).stroke();
        doc
          .font("Helvetica-Bold")
          .fontSize(8.89)
          .text(text, LEFT + ROW_PAD, y + ROW_PAD - 1, {
            width: CONTENT_W - ROW_PAD * 2,
          });
        doc.y = y + h;
        doc.x = LEFT;
      }

      function numRow(num: number, label: string, value?: string | null) {
        tableRow(`${num}  ${label}`, value);
      }

      function subRow(roman: string, label: string, value?: string | null) {
        tableRow(`      ${roman}) ${label}`, value);
      }

      const addrLine = [donor.address, donor.city, donor.state]
        .filter(Boolean)
        .join(", ");

      tableSectionHeader("Basic Information");
      numRow(1, "Identification number (Donor ID)-", donor.displayCode);
      numRow(
        2,
        "Age/Date of birth-",
        donor.dateOfBirth ? `${age} (${fmtDate(donor.dateOfBirth)})` : age,
      );
      numRow(3, "Aadhar No-", donor.aadhaarNumber);
      numRow(4, "Place of birth-", donor.placeOfBirth);
      numRow(5, "Marital status-", donor.maritalStatus);
      numRow(6, "Education :", "");
      subRow("i", "Donor", donor.qualification);
      subRow("ii", "Spouse", donor.spouseEducation);
      numRow(7, "Occupation-", "");
      subRow("i", "Donor", donor.occupation);
      subRow("ii", "Spouse", donor.spouseOccupation);
      numRow(
        8,
        "Monthly Income-",
        donor.monthlyIncome != null ? String(donor.monthlyIncome) : null,
      );
      numRow(9, "Religion-", donor.religion);
      numRow(10, "Address-", addrLine);
      numRow(11, "Telephone-", donor.mobileNumber);
      numRow(12, "Email", "");

      tableSectionHeader("History");
      numRow(13, "Obstetric History", "");
      subRow(
        "i",
        "Number of deliveries-",
        donor.numberOfDeliveries != null
          ? String(donor.numberOfDeliveries)
          : null,
      );
      subRow(
        "ii",
        "Number of abortions-",
        donor.numberOfAbortions != null
          ? String(donor.numberOfAbortions)
          : null,
      );
      numRow(14, "Menstrual history", donor.menstrualHistory);
      numRow(
        15,
        "History of use of any contraceptives",
        donor.contraceptiveHistory,
      );
      numRow(16, "Medical History", med.medicalHistory);
      numRow(
        17,
        "Family history from the medical point of view",
        med.familyMedicalHistory,
      );
      numRow(
        18,
        "History of any abnormality in a child of the Donor",
        med.childAbnormalityHistory,
      );
      numRow(19, "History of blood transfusion", med.bloodTransfusionHistory);
      numRow(20, "History of substance abuse", med.substanceAbuseHistory);
      numRow(
        21,
        "History of any genetic abnormality, if available any results of tests undertaken in relation to that abnormality",
        med.geneticAbnormalityHistory,
      );

      tableSectionHeader("Investigations");
      numRow(
        22,
        "Blood group and RH status",
        med.bloodGroup ? "Report Attached" : "",
      );
      numRow(23, "Complete blood picture", "");
      subRow("i", "Hb", med.hemoglobin);
      subRow("ii", "Total RBC Count", attached(med.totalRBCCountDone));
      subRow("iii", "Total WBC Count", attached(med.totalWBCCountDone));
      subRow(
        "iv",
        "Differential WBC Count",
        attached(med.differentialWBCCountDone),
      );
      subRow("v", "Platelet count", attached(med.plateletCountDone));
      subRow("vi", "Peripheral smear", attached(med.peripheralSmearDone));
      numRow(24, "Random blood sugar", attached(med.randomBloodSugarDone));
      numRow(
        25,
        "Blood urea/ Serum creatine",
        attached(med.bloodUreaDone || med.serumCreatinineDone),
      );
      numRow(26, "SGPT", attached(med.sgptDone));
      numRow(
        27,
        "Routine urine examination",
        attached(med.urineExaminationDone),
      );
      numRow(28, "HbAg status", med.hbsAgStatus);
      numRow(29, "Hepatitis C status", med.hcvStatus);
      numRow(
        30,
        "HIV status with date of the tests done",
        med.hivStatus
          ? `${med.hivStatus}${
              donor.consultationDate
                ? ` (${fmtDate(donor.consultationDate)})`
                : ""
            }`
          : null,
      );
      numRow(
        31,
        "Hemoglobin A2 (for Thalassemia) status",
        attached(med.hemoglobinA2ThalassemiaDone),
      );
      numRow(
        32,
        "Any other specific test 2)",
        attached(med.otherSpecificTestsDone),
      );
      numRow(33, "Sexually transmitted diseases", attached(med.stdTestDone));

      tableSectionHeader("Features");
      numRow(34, "Height-", donor.height);
      numRow(35, "Weight-", donor.weight);
      numRow(36, "Colour of skin-", donor.skinTone);
      numRow(37, "Colour of hair-", donor.hairColour);
      numRow(38, "Colour of eyes-", donor.eyeColour);

      tableSectionHeader("Detailed Physical Examination");
      numRow(39, "Pulse-", med.pulse != null ? String(med.pulse) : null);
      numRow(40, "Blood pressure-", med.bloodPressure);
      numRow(
        41,
        "Temperature-",
        med.temperature != null ? String(med.temperature) : null,
      );
      numRow(42, "Respiratory system", attached(med.respiratorySystemDone));
      numRow(
        43,
        "Cardiovascular system",
        attached(med.cardiovascularSystemDone),
      );
      numRow(
        44,
        "Per abdominal examination",
        attached(med.perAbdominalExaminationDone),
      );

      const otherSystemsValue =
        attached(med.otherSystemExaminationDone) ||
        "........................................................................................................";
      tableRow("Other Systems", otherSystemsValue);

      ensureSpace(80);
      doc.moveDown(0.6);
      doc
        .fontSize(7.99)
        .font("Helvetica")
        .text(
          "1. To be carried out within 15 days prior to oocyte donation",
          LEFT,
          doc.y,
          { width: CONTENT_W },
        );
      doc.text(
        "2. Any additional test carried out on the basis of the history and examination of donor",
        { width: CONTENT_W },
      );
      doc.moveDown(0.4);
      doc.text(
        "To the patient, a copy of this form without items 16-26 filled in, may be given when asked for " +
          "investigations in items 16-26 may be done when the patient has chosen the donor provision " +
          "subject to the results of tests in items 16-26 being satisfactory.",
        { align: "justify", width: CONTENT_W },
      );

      ensureSpace(90 + (hasSeal() ? SEAL_HEIGHT + 70 : 0));
      doc.moveDown(2);
      doc
        .fontSize(9.34)
        .font("Helvetica")
        .text("Name(s) and signature(s) of Donor", { align: "right" });
      // 5 rows of space below the donor-signature text, then the seal
      // (right-aligned under that text).
      sealBlock(RIGHT - SEAL_WIDTH, 5, 0, 90);
      doc.x = LEFT;
      doc.moveDown(1.5);
      doc.font("Helvetica-Bold").fontSize(9.91).text(ART.name);
      doc.moveDown(2.5);
      doc.font("Helvetica").text("Authorised Signatory");

      drawFooter();

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}