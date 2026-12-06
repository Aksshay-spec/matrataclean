// server/modules/requestDocument/utils/loadBankBranding.ts
//
// Resolves the "approved by bank" branding for a generated donor document:
// bank name + contact details, the theme colour set on the bank profile page,
// and the signature / stamp images uploaded on the Add Bank form.
//
// Returns null when the request was NOT approved under a bank (i.e. Matrata's
// own request) — the PDF generator then keeps Matrata's default look.
import { prisma } from "../../../config/db";
import type { PdfBranding } from "./generateDonorDocumentPdf";

// Same defaults the generator uses for Matrata's own documents.
const DEFAULT_HEADER_COLOR = "#1e6b3a";
const DEFAULT_FOOTER_COLOR = "#0f2a3f";
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

// pdfkit only embeds JPEG and PNG — verify by magic bytes so a bad file can
// never break the whole PDF.
function isPngOrJpeg(buf: Buffer): boolean {
  if (buf.length < 4) return false;
  const png = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e;
  const jpg = buf[0] === 0xff && buf[1] === 0xd8;
  return png || jpg;
}

async function fetchImage(url?: string | null): Promise<Buffer | null> {
  if (!url) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    return isPngOrJpeg(buf) ? buf : null;
  } catch {
    return null;
  }
}

export async function loadBankBranding(
  bankId?: string | null,
): Promise<PdfBranding | null> {
  if (!bankId) return null;

  const bank = await prisma.user.findFirst({
    where: { id: bankId, role: "BANK" },
    select: {
      name: true,
      email: true,
      phoneNumber: true,
      address: true,
      city: true,
      state: true,
      signatureUrl: true,
      stampUrl: true,
    },
  });
  if (!bank) return null;

  const theme = await prisma.bankTheme.findUnique({
    where: { bankKey: bankId },
  });
  const themeColor =
    theme?.color && HEX_COLOR.test(theme.color) ? theme.color : null;

  const [signature, stamp] = await Promise.all([
    fetchImage(bank.signatureUrl),
    fetchImage(bank.stampUrl),
  ]);

  return {
    bankName: bank.name,
    headerColor: themeColor ?? DEFAULT_HEADER_COLOR,
    footerColor: themeColor ?? DEFAULT_FOOTER_COLOR,
    phone: bank.phoneNumber ?? "",
    email: bank.email ?? "",
    address: [bank.address, bank.city, bank.state].filter(Boolean).join(", "),
    // The stamp doubles as the bank's logo (letterhead + watermark).
    logo: stamp,
    signature,
    stamp,
  };
}