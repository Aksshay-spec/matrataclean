// src/lib/bankImage.ts
//
// Rules for a bank's signature / stamp images. They match the backend
// (JPG or PNG only).

export const BANK_IMAGE_TYPES = ["image/jpeg", "image/png"];
export const BANK_IMAGE_MAX_MB = 10;

/** Returns an error message if the file can't be used, otherwise null. */
export function getBankImageError(file: File): string | null {
  if (!BANK_IMAGE_TYPES.includes(file.type)) {
    return "Please upload a JPG or PNG image.";
  }
  if (file.size > BANK_IMAGE_MAX_MB * 1024 * 1024) {
    return `Image must be ${BANK_IMAGE_MAX_MB} MB or smaller.`;
  }
  return null;
}