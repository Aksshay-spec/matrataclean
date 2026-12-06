// server/modules/bank/controllers/bank.controller.ts
import type { Request, Response } from "express";

import {
  assignDonorsSchema,
  createBankSchema,
  updateBankSchema,
} from "../validators/bank.validator";
import { bankService } from "../services/bank.service";
import type { BankFiles } from "../services/bank.service";
import type { UploadedFile } from "../../../shared/imagekit/imagekit.service";

function paramId(req: Request): string {
  return Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
}

// Pulls the optional `signature` / `stamp` images out of a multipart request.
// Throws INVALID_FILE_TYPE if either is not an image.
function filesFromRequest(req: Request): BankFiles {
  const map = req.files as Record<string, UploadedFile[]> | undefined;
  const files: BankFiles = {};
  const signature = map?.signature?.[0];
  const stamp = map?.stamp?.[0];

  for (const f of [signature, stamp]) {
    if (f && !["image/jpeg", "image/png"].includes(f.mimetype)) {
      throw new Error("INVALID_FILE_TYPE");
    }
  }
  if (signature) files.signature = signature;
  if (stamp) files.stamp = stamp;
  return files;
}

function sendFileError(error: any, res: Response): boolean {
  if (error.message === "INVALID_FILE_TYPE") {
    res.status(400).json({
      success: false,
      message: "Signature and stamp must be JPG or PNG images.",
    });
    return true;
  }
  if (error.message?.startsWith("IMAGEKIT_UPLOAD_FAILED")) {
    res.status(502).json({
      success: false,
      message: "Failed to upload files to storage. Please try again.",
    });
    return true;
  }
  return false;
}

class BankController {
  async createBank(req: Request, res: Response) {
    try {
      const payload = createBankSchema.parse(req.body);
      // req.user is the decoded JWT (AuthTokenPayload) -> { userId, role }
      const bank = await bankService.createBank(
        payload,
        req.requestId,
        req.user?.userId,
        filesFromRequest(req),
      );

      return res.status(201).json({
        success: true,
        message: "Bank added successfully.",
        data: bank,
      });
    } catch (error: any) {
      if (sendFileError(error, res)) return;
      if (error.message === "CONTACT_ALREADY_EXISTS") {
        return res.status(409).json({
          success: false,
          message: "An account with this email or phone number already exists.",
        });
      }
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[createBank] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async checkContactExists(req: Request, res: Response) {
    try {
      const email =
        typeof req.query.email === "string" ? req.query.email : undefined;
      const phoneNumber =
        typeof req.query.phoneNumber === "string"
          ? req.query.phoneNumber
          : undefined;
      const excludeId =
        typeof req.query.excludeId === "string"
          ? req.query.excludeId
          : undefined;

      const exists = await bankService.checkContactExists(
        email,
        phoneNumber,
        excludeId,
      );
      return res.status(200).json({ success: true, data: { exists } });
    } catch (error: any) {
      console.error("[checkContactExists] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getAllBanks(_req: Request, res: Response) {
    try {
      const banks = await bankService.getAllBanks();
      return res
        .status(200)
        .json({ success: true, count: banks.length, data: banks });
    } catch (error: any) {
      console.error("[getAllBanks] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getBankById(req: Request, res: Response) {
    try {
      const bank = await bankService.getBankById(paramId(req));
      if (!bank) {
        return res
          .status(404)
          .json({ success: false, message: "Bank not found." });
      }
      return res.status(200).json({ success: true, data: bank });
    } catch (error: any) {
      console.error("[getBankById] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateBank(req: Request, res: Response) {
    try {
      const payload = updateBankSchema.parse(req.body);
      const bank = await bankService.updateBank(
        paramId(req),
        payload,
        req.requestId,
        filesFromRequest(req),
      );
      return res.status(200).json({
        success: true,
        message: "Bank updated successfully.",
        data: bank,
      });
    } catch (error: any) {
      if (sendFileError(error, res)) return;
      if (error.message === "BANK_NOT_FOUND") {
        return res
          .status(404)
          .json({ success: false, message: "Bank not found." });
      }
      if (error.message === "CONTACT_ALREADY_EXISTS") {
        return res.status(409).json({
          success: false,
          message: "An account with this email or phone number already exists.",
        });
      }
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[updateBank] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }


  async getDashboardStats(req: Request, res: Response) {
    try {
      const bankId =
        typeof req.query.bankId === "string" && req.query.bankId.trim()
          ? req.query.bankId.trim()
          : "MATRATA";

      const stats = await bankService.getDashboardStats(bankId);
      return res.status(200).json({ success: true, data: stats });
    } catch (error: any) {
      if (error.message === "BANK_NOT_FOUND") {
        return res
          .status(404)
          .json({ success: false, message: "Bank not found." });
      }
      console.error("[getDashboardStats] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async listDonorAssignments(_req: Request, res: Response) {
    try {
      const donors = await bankService.listDonorAssignments();
      return res
        .status(200)
        .json({ success: true, count: donors.length, data: donors });
    } catch (error: any) {
      console.error("[listDonorAssignments] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async assignDonors(req: Request, res: Response) {
    try {
      const payload = assignDonorsSchema.parse(req.body);
      const result = await bankService.assignDonors(
        payload.bankId,
        payload.donorIds,
        req.requestId,
      );
      return res.status(200).json({
        success: true,
        message: `${result.updated} donor(s) updated.`,
        data: result,
      });
    } catch (error: any) {
      if (error.message === "BANK_NOT_FOUND") {
        return res
          .status(404)
          .json({ success: false, message: "Bank not found." });
      }
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[assignDonors] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async deleteBank(req: Request, res: Response) {
    try {
      await bankService.deleteBank(paramId(req), req.requestId);
      return res
        .status(200)
        .json({ success: true, message: "Bank deleted successfully." });
    } catch (error: any) {
      if (error.message === "BANK_NOT_FOUND") {
        return res
          .status(404)
          .json({ success: false, message: "Bank not found." });
      }
      console.error("[deleteBank] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const bankController = new BankController();