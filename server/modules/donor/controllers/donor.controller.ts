// server/modules/donor/controllers/donor.controller.ts
import type { Request, Response } from "express";

import {
  createDonorSchema,
  updateDonorSchema,
  updateDonorStatusSchema,
} from "../validators/donor.validator";

import { donorService } from "../services/donor.service";
import { extractAadhaarFromImages } from "../services/aadhaarOcr.service";
import { prisma } from "../../../config/db";

import type { UploadedFile } from "../../../shared/imagekit/imagekit.service";
import {
  HEALTH_REPORT_DOCUMENT_KEYS,
  type HealthReportDocumentKey,
  type DonorAttribution,
} from "../types/donor.types";

/**
 * Resolves the centerId for the currently authenticated user, if any.
 * Only CENTER-role users resolve to a centerId — everyone else (ADMIN,
 * AGENT, SUB_AGENT) simply gets `undefined` here, which is correct: a
 * donor added by a sub-agent or agent isn't tied to any center.
 */
async function getCenterIdFromRequest(
  req: Request,
): Promise<string | undefined> {
  const user = (req as any).user;
  if (!user || user.role !== "CENTER") return undefined;

  const center = await prisma.center.findUnique({
    where: { userId: user.userId },
  });
  return center?.id;
}

/**
 * NEW — builds the full attribution object for donor creation, uniform
 * across every role. This is the seam that makes "who can add a donor"
 * a purely additive question (adding AGENT later needs zero changes
 * here — it already falls into the "createdById/createdByRole only"
 * branch that SUB_AGENT uses today).
 */
async function getAttributionFromRequest(
  req: Request,
): Promise<DonorAttribution> {
  const user = (req as any).user;
  const centerId = await getCenterIdFromRequest(req);

  return {
    centerId,
    createdById: user?.userId,
    createdByRole: user?.role,
  };
}

/**
 * NEW — resolves which Bank a newly created donor belongs to.
 * Only an ADMIN may place a donor under a bank; for every other role the
 * field is ignored. "MATRATA" / missing -> undefined (Matrata's own donor).
 * Throws BANK_NOT_FOUND if the id isn't a real BANK account.
 */
async function getBankIdForCreate(req: Request): Promise<string | undefined> {
  const user = (req as any).user;
  if (!user || user.role !== "ADMIN") return undefined;

  const raw = (req.body as any)?.bankId;
  if (typeof raw !== "string" || !raw.trim() || raw === "MATRATA") {
    return undefined;
  }

  const bank = await prisma.user.findFirst({
    where: { id: raw.trim(), role: "BANK" },
    select: { id: true },
  });
  if (!bank) throw new Error("BANK_NOT_FOUND");
  return bank.id;
}

class DonorController {
  async createDonor(req: Request, res: Response) {
    try {
      const payload = createDonorSchema.parse(req.body);
      const attribution = {
        ...(await getAttributionFromRequest(req)),
        bankId: await getBankIdForCreate(req),
      };

      const donor = await donorService.createDonor(
        payload,
        req.requestId,
        attribution,
      );

      return res.status(201).json({
        success: true,
        message: "Donor created successfully.",
        data: donor,
      });
    } catch (error: any) {
      if (error.message === "AADHAAR_ALREADY_EXISTS") {
        return res.status(409).json({
          success: false,
          message: "Aadhaar Number already exists.",
        });
      }
      if (error.message === "BANK_NOT_FOUND") {
        return res.status(400).json({
          success: false,
          message: "Selected bank was not found.",
        });
      }
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[createDonor] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async checkAadhaarExists(req: Request, res: Response) {
    try {
      const aadhaarNumber = Array.isArray(req.params.aadhaar)
        ? req.params.aadhaar[0]
        : req.params.aadhaar;

      const exists = await donorService.checkAadhaarExists(aadhaarNumber);

      return res.status(200).json({
        success: true,
        data: { aadhaarNumber, exists },
      });
    } catch (error: any) {
      console.error("[checkAadhaarExists] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Reads an uploaded Aadhaar card image (front and/or back, max 2 images)
   * with OCR and tells the caller whether a donor with that Aadhaar number
   * already exists. The images are processed in memory and not stored.
   */
  async extractAadhaar(req: Request, res: Response) {
    try {
      const files = ((req as any).files ?? []) as Array<{
        mimetype: string;
        buffer: Buffer;
      }>;

      if (files.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Please upload an image of the Aadhaar card.",
        });
      }
      if (files.some((f) => !f.mimetype.startsWith("image/"))) {
        return res.status(400).json({
          success: false,
          message: "Please upload the Aadhaar as an image (JPG, PNG or WEBP).",
        });
      }

      const extracted = await extractAadhaarFromImages(
        files.map((f) => f.buffer),
      );

      const exists = extracted.aadhaarNumber
        ? await donorService.checkAadhaarExists(extracted.aadhaarNumber)
        : false;

      return res.status(200).json({
        success: true,
        data: { ...extracted, exists },
      });
    } catch (error: any) {
      console.error("[extractAadhaar] error:", error);
      return res.status(500).json({
        success: false,
        message: "Could not read the Aadhaar image. Please try a clearer photo.",
      });
    }
  }

  /**
   * ADMIN — get every donor in the system, with creator info attached.
   */
  async getAllDonors(req: Request, res: Response) {
    try {
      // NEW — an ADMIN can scope the list to one bank via ?bankId=
      // ("MATRATA" or a bank id). Ignored for every other role, and when
      // omitted the full list is returned exactly as before.
      const user = (req as any).user;
      const rawBankId =
        typeof req.query.bankId === "string" ? req.query.bankId.trim() : "";
      const bankId =
        user?.role === "ADMIN" && rawBankId ? rawBankId : undefined;

      const donors = await donorService.getAllDonors(bankId);

      return res.status(200).json({
        success: true,
        count: donors.length,
        data: donors,
      });
    } catch (error: any) {
      console.error("[getAllDonors] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * CENTER — get only donors added under the logged-in center.
   */
  async getMyDonors(req: Request, res: Response) {
    try {
      const centerId = await getCenterIdFromRequest(req);

      if (!centerId) {
        return res.status(403).json({
          success: false,
          message: "No center context found for this user.",
        });
      }

      const donors = await donorService.getDonorsByCenter(centerId);

      return res.status(200).json({
        success: true,
        count: donors.length,
        data: donors,
      });
    } catch (error: any) {
      console.error("[getMyDonors] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * NEW — role-agnostic "donors I personally created" endpoint. Used by
   * SUB_AGENT today; AGENT can use the exact same endpoint later with no
   * backend changes, since it's keyed purely on the caller's own userId.
   */
  async getMyCreatedDonors(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      if (!user?.userId) {
        return res.status(401).json({
          success: false,
          message: "Not authenticated.",
        });
      }

      const donors = await donorService.getDonorsByCreatorId(user.userId);

      return res.status(200).json({
        success: true,
        count: donors.length,
        data: donors,
      });
    } catch (error: any) {
      console.error("[getMyCreatedDonors] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getDonorById(req: Request, res: Response) {
    try {
      const donorId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const donor = await donorService.getDonorById(donorId);

      if (!donor) {
        return res.status(404).json({
          success: false,
          message: "Donor not found.",
        });
      }

      return res.status(200).json({ success: true, data: donor });
    } catch (error: any) {
      console.error("[getDonorById] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateDonor(req: Request, res: Response) {
    try {
      const donorId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const payload = updateDonorSchema.parse(req.body);
      const donor = await donorService.updateDonor(
        donorId,
        payload,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Donor updated successfully.",
        data: donor,
      });
    } catch (error: any) {
      console.error("[updateDonor] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * NEW — ADMIN ONLY. Changes a donor's status and records the transition
   * in DonorStatusHistory.
   */
  async updateDonorStatus(req: Request, res: Response) {
    try {
      const donorId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const { status, remarks } = updateDonorStatusSchema.parse(req.body);
      const user = (req as any).user;

      const donor = await donorService.updateDonorStatus(
        donorId,
        status,
        req.requestId,
        user?.userId,
        remarks,
      );

      return res.status(200).json({
        success: true,
        message: "Donor status updated successfully.",
        data: donor,
      });
    } catch (error: any) {
      if (error.message === "DONOR_NOT_FOUND") {
        return res.status(404).json({
          success: false,
          message: "Donor not found.",
        });
      }
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[updateDonorStatus] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async uploadDonorPhoto(req: Request, res: Response) {
    try {
      const donorId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const file = req.file as UploadedFile | undefined;

      if (!file) {
        return res.status(400).json({
          success: false,
          message: "No photo uploaded. Please attach an image file.",
        });
      }

      if (!file.mimetype.startsWith("image/")) {
        return res.status(400).json({
          success: false,
          message: "Donor photo must be an image (JPEG, PNG, or WEBP).",
        });
      }

      const result = await donorService.uploadDonorPhoto(
        donorId,
        file,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Donor photo uploaded successfully.",
        data: result,
      });
    } catch (error: any) {
      if (error.message === "DONOR_NOT_FOUND") {
        return res.status(404).json({
          success: false,
          message: "Donor not found.",
        });
      }
      if (error.message?.startsWith("IMAGEKIT_UPLOAD_FAILED")) {
        return res.status(502).json({
          success: false,
          message: "Failed to upload photo to storage. Please try again.",
        });
      }
      console.error("[uploadDonorPhoto] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async uploadHealthReports(req: Request, res: Response) {
    try {
      const donorId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const filesMap = req.files as Record<string, UploadedFile[]> | undefined;

      const documents: Partial<Record<HealthReportDocumentKey, UploadedFile>> =
        {};

      if (filesMap) {
        for (const key of HEALTH_REPORT_DOCUMENT_KEYS) {
          const fileForSlot = filesMap[key]?.[0];
          if (fileForSlot) {
            documents[key] = fileForSlot;
          }
        }
      }

      const uploadedSlots = Object.keys(documents);

      if (uploadedSlots.length === 0) {
        return res.status(400).json({
          success: false,
          message:
            "No documents uploaded. Please attach at least one document (document1–document10).",
        });
      }

      const result = await donorService.uploadHealthReports(
        donorId,
        documents,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: `${uploadedSlots.length} document(s) uploaded successfully.`,
        data: result,
      });
    } catch (error: any) {
      if (error.message?.startsWith("IMAGEKIT_UPLOAD_FAILED")) {
        return res.status(502).json({
          success: false,
          message: "Failed to upload files to storage. Please try again.",
        });
      }
      console.error("[uploadHealthReports] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * NEW — AGENT: donors added by sub-agents, not yet claimed by any
   * agent, optionally filtered by the sub-agent's state/city.
   */
  async getSubAgentDonorsForAgent(req: Request, res: Response) {
    try {
      const state =
        typeof req.query.state === "string" ? req.query.state : undefined;
      const city =
        typeof req.query.city === "string" ? req.query.city : undefined;

      const donors = await donorService.getSubAgentDonorsAvailableToClaim({
        state,
        city,
      });

      return res.status(200).json({
        success: true,
        count: donors.length,
        data: donors,
      });
    } catch (error: any) {
      console.error("[getSubAgentDonorsForAgent] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * NEW — AGENT: donors this agent created directly OR claimed from
   * the sub-agent pool.
   */
  async getMyAgentDonors(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      if (!user?.userId) {
        return res
          .status(401)
          .json({ success: false, message: "Not authenticated." });
      }

      const donors = await donorService.getDonorsForAgent(user.userId);

      return res.status(200).json({
        success: true,
        count: donors.length,
        data: donors,
      });
    } catch (error: any) {
      console.error("[getMyAgentDonors] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * NEW — AGENT: claim + complete a sub-agent-originated donor.
   */
  async claimDonor(req: Request, res: Response) {
    try {
      const donorId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const payload = updateDonorSchema.parse(req.body);
      const user = (req as any).user;

      if (!user?.userId) {
        return res
          .status(401)
          .json({ success: false, message: "Not authenticated." });
      }

      const donor = await donorService.claimDonorByAgent(
        donorId,
        payload,
        user.userId,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Donor claimed and updated successfully.",
        data: donor,
      });
    } catch (error: any) {
      if (error.message === "DONOR_NOT_FOUND") {
        return res.status(404).json({ success: false, message: "Donor not found." });
      }
      if (error.message === "DONOR_ALREADY_CLAIMED") {
        return res.status(409).json({
          success: false,
          message: "This donor has already been added by another agent.",
        });
      }
      if (error.message === "AADHAAR_ALREADY_EXISTS") {
        return res.status(409).json({
          success: false,
          message: "Aadhaar Number already exists.",
        });
      }
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[claimDonor] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const donorController = new DonorController();