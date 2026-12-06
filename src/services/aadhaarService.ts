// src/services/aadhaarService.ts
import { api } from "@/lib/api";

export type AadhaarExtract = {
  aadhaarNumber: string | null;
  /** true when the number passes the Aadhaar (Verhoeff) checksum */
  aadhaarVerified: boolean;
  fullName: string | null;
  /** YYYY-MM-DD */
  dateOfBirth: string | null;
  yearOfBirth: string | null;
  gender: "MALE" | "FEMALE" | "OTHER" | null;
  address: string | null;
  pinCode: string | null;
  district: string | null;
  vtc: string | null;
  stateName: string | null;
  /** a donor with this Aadhaar number is already in the database */
  exists: boolean;
};

export const aadhaarService = {
  /**
   * Uploads the Aadhaar card image(s) (front and/or back) and returns the
   * details read from them plus whether the donor already exists.
   */
  async extract(files: File[]): Promise<AadhaarExtract> {
    const formData = new FormData();
    files.forEach((file) => formData.append("aadhaar", file));

    const response = await api.post("/donors/aadhaar-extract", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: 120000, // OCR can take a few seconds on the first request
    });
    return response.data.data as AadhaarExtract;
  },
};