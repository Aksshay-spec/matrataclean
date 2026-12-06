// server/modules/requestDocument/utils/generateDonorUndertakingPdf.ts
// "Undertaking by ART Bank – Donor" PDF — a second document that is viewed /
// downloaded together with the Donor's Affidavit (see
// generateDonorAffidavitPdf.ts). Its wording follows the scanned, notarised
// sample ("Adobe Scan 1 Oct 2026.pdf"): an undertaking given by the ART Bank
// to the ART Clinic about the oocyte donor.
//
// Like the affidavit, this is a plain page of text: no letterhead, no logo,
// no footer, and NO stamp-paper / notary image. The blank area at the top of
// the page is exactly what the Full / Half / 40% layouts are for — the center
// prints this on real stamp paper, so the text just has to start lower down.
//
// Full / Half / 40% behave exactly like the affidavit: they use the SAME
// AFFIDAVIT_LAYOUT_START_RATIO table (imported, not copied), so changing the
// 40% value in generateDonorAffidavitPdf.ts changes both documents.
//
// Requires: npm install pdfkit && npm install --save-dev @types/pdfkit
import PDFDocument from "pdfkit";
import {
  AFFIDAVIT_LAYOUT_START_RATIO,
  SEAL_HEIGHT,
  drawSeal,
  sealAvailable,
  type AffidavitLayout,
  type DonorForAffidavitPdf,
} from "./generateDonorAffidavitPdf";

// The undertaking also needs the donor's Aadhaar number and the ART clinic's
// name / address. These are all columns on the Donor record, so the Prisma
// donor passed in by requestDocumentUndertaking.service.ts already has them;
// they are only declared here so the shared affidavit type stays untouched.
export type DonorForUndertakingPdf = DonorForAffidavitPdf & {
  aadhaarNumber?: string | null;
  clinicName?: string | null;
  clinicAddress?: string | null;
};

const ART_BANK = {
  name: process.env.ART_BANK_NAME || "Matrata Private Limited",
  registeredAddress:
    process.env.ART_BANK_REGISTERED_ADDRESS ||
    "104/10, 1st Floor, Madhyam Marg, Mansarovar, Jaipur",
  regNo: process.env.ART_BANK_REG_NO || "",
  signatoryName: process.env.ART_BANK_SIGNATORY_NAME || "Kittu",
  signatoryDesignation:
    process.env.ART_BANK_SIGNATORY_DESIGNATION || "Manager",
};

// Heading printed at the top of the document.
const UNDERTAKING_TITLE = "UNDERTAKING BY ART BANK-DONOR";

const DASH = "\u2014";

function fmt(value?: string | number | null): string {
  if (value === null || value === undefined) return DASH;
  const str = String(value).trim();
  return str.length ? str : DASH;
}

export function generateDonorUndertakingPdf(
  donor: DonorForUndertakingPdf,
  layout: AffidavitLayout = "full",
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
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

      // Only the FIRST page is pushed down; later pages added by
      // ensureSpace() start at the normal top margin.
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

      // "Label: value" line — bold label, regular value.
      function field(label: string, value: string) {
        ensureSpace(16);
        doc.font("Helvetica-Bold").text(`${label}: `, { continued: true });
        doc.font("Helvetica").text(value);
      }

      // A justified body paragraph that is never split across a page start
      // awkwardly (it moves to the next page whole if it would not fit).
      function paragraph(text: string) {
        const h = doc.heightOfString(text, {
          width: CONTENT_W,
          align: "justify",
        });
        ensureSpace(h + 10);
        doc.font("Helvetica").text(text, { align: "justify" });
        doc.moveDown(0.45);
      }

      // ─── Heading ───────────────────────────────────────────────────
      doc
        .fontSize(12)
        .font("Helvetica-Bold")
        .text(UNDERTAKING_TITLE, { align: "center", underline: true });
      doc.moveDown(1);
      doc.fontSize(10).font("Helvetica");

      // ─── ART Bank block ────────────────────────────────────────────
      field("Name of ART Bank", ART_BANK.name);
      field("Registered Address", ART_BANK.registeredAddress);
      field("Registration Number", ART_BANK.regNo);
      doc.moveDown(0.5);
      field("Date", "____ / ____ / ________");
      doc.moveDown(0.5);

      // ─── To: ART Clinic ────────────────────────────────────────────
      doc.font("Helvetica-Bold").text("To");
      doc.moveDown(0.5);
      field("Name of ART Clinic", fmt(donor.clinicName));
      field("Address", fmt(donor.clinicAddress));
      doc.moveDown(0.75);

      // ─── Body ──────────────────────────────────────────────────────
      ensureSpace(40);
      doc.font("Helvetica-Bold").text("UNDERTAKING");
      doc.moveDown(0.5);
      doc.font("Helvetica");

      const relationPrefix =
        donor.maritalStatus?.toLowerCase() === "married" ? "W/o" : "D/o";

      paragraph(
        `We, ${ART_BANK.name}, a duly registered assisted reproductive Technology (ART) Bank under the Assisted Reproductive Technology (Regulation) Act, 2021.`,
      );

      // Paragraph 2 has the donor's name and Aadhaar number in bold, so it
      // is written in pieces rather than through paragraph().
      const donorLine = `Mrs ${fmt(donor.fullName)} ${relationPrefix} ${fmt(
        donor.spouseName,
      )}`;
      const aadhaar = `${fmt(donor.aadhaarNumber)} `;
      const para2Before = `Having its registered office at ${ART_BANK.registeredAddress} through our undersigned Authorized Signatory, hereby solemnly affirm and undertake that the Oocyte Donor namely:- `;
      const para2Middle = `, bearing Aadhar card:- `;
      const para2After = `("Donor") has been registered, screened, counseled, and managed strictly in accordance with the provisions of the Assisted Reproductive Technology (Regulation) Act, 2021, the Rules framed thereunder.`;
      const para2Height = doc.heightOfString(
        para2Before + donorLine + para2Middle + aadhaar + para2After,
        { width: CONTENT_W, align: "justify" },
      );
      ensureSpace(para2Height + 10);
      doc
        .font("Helvetica")
        .text(para2Before, { align: "justify", continued: true });
      doc.font("Helvetica-Bold").text(donorLine, { continued: true });
      doc.font("Helvetica").text(para2Middle, { continued: true });
      doc.font("Helvetica-Bold").text(aadhaar, { continued: true });
      doc.font("Helvetica").text(para2After, { align: "justify" });
      doc.moveDown(0.45);

      paragraph(
        "We confirm that the aforesaid Donor meets the eligibility criteria prescribed under the ART law, the Donor has undergone all mandatory medical screening tests including those for infections and communicable diseases, certified to be physically fit for oocyte donation as required by law.",
      );

      paragraph(
        "Free prior, informed, and written consent of the Donor has been duly obtained after appropriate counseling regarding the medical procedure, associated legal implications and her rights and obligation under the law.",
      );

      paragraph(
        "We further affirm that the Donor is a first time donor and has not donated oocytes at anytime either through one Bank or elsewhere in her lifetime. We have adequate measures within our system that shall ensure that the Donor is not permitted to donate oocytes again in future at our Bank, in compliance with the statutory mandate under the ART Act.",
      );

      paragraph(
        "We undertake that the Bank has not supplied oocyte of the same Donor to more than one commissioning couple/single women or clinic. We further confirm that the donation by the Donor is altruistic and for the said donation, no payments/benefits/rewards or compensation has been provided by us or the ART clinic.",
      );

      paragraph(
        "We undertake that identity, personal details, and records of the Donor has been and shall continue to be kept strictly confidential and shall not be disclosed to the commissioning couple, single woman, offspring, or any third party, except to statutory or regulatory authorities as required under applicable law.",
      );

      paragraph(
        "Complete and accurate records of the Donor are being maintained by the ART Bank and shall be duly uploaded to the National ART Registry within the prescribed timelines.",
      );

      paragraph(
        "We acknowledge that any misrepresentation, suppression of facts, or non-compliance with the provision of the Assisted Reproductive Technology (Regulation) Act, 2021 and the Rules made there under shall render the ART Bank liable to appropriate penal action as provided under law and the ART clinic shall not be liable for the same.",
      );

      // ─── Declaration ───────────────────────────────────────────────
      const declLabel = "DECLARATION: ";
      const declText =
        "We hereby declare that the statements made herein are true, correct and complete to the best of our knowledge and belief.";
      const declHeight = doc.heightOfString(declLabel + declText, {
        width: CONTENT_W,
        align: "justify",
      });
      ensureSpace(declHeight + 10);
      doc
        .font("Helvetica-Bold")
        .text(declLabel, { align: "justify", continued: true });
      doc.font("Helvetica").text(declText, { align: "justify" });
      doc.moveDown(1);

      // ─── Signatory block ───────────────────────────────────────────
      // Keep the whole signatory block together with the (large) seal that
      // goes under "Seal/Stamp of ART Bank".
      ensureSpace(100 + (sealAvailable() ? SEAL_HEIGHT + 10 : 0));
      doc.text("For and on behalf of the ART Bank");
      doc.moveDown(1);
      field("Authorized Signatory", ART_BANK.name);
      field("Name", ART_BANK.signatoryName);
      field("Designation", ART_BANK.signatoryDesignation);
      doc.font("Helvetica-Bold").text("Signature:");
      doc.font("Helvetica-Bold").text("Seal/Stamp of ART Bank");
      doc.font("Helvetica");

      // ── Seal image right below the "Seal/Stamp of ART Bank" text ──
      if (sealAvailable()) {
        doc.moveDown(0.3);
        ensureSpace(SEAL_HEIGHT + 6);
        drawSeal(doc, LEFT, doc.y);
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}