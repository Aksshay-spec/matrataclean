// server/modules/sub-agent/controllers/subAgentAccount.controller.ts
import type { Request, Response } from "express";
import { subAgentService } from "../services/subAgent.service";
import { subAgentBankDetailsService } from "../services/subAgentBankDetails.service";
import { subAgentBankDetailsSchema } from "../validators/subAgentBankDetails.validator";

class SubAgentAccountController {
  async getMyCommissionRate(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res
          .status(401)
          .json({ success: false, message: "Not authenticated." });
      }

      const subAgent = await subAgentService.getSubAgentById(userId);

      if (!subAgent) {
        return res
          .status(404)
          .json({ success: false, message: "Sub-Agent not found." });
      }

      return res.status(200).json({
        success: true,
        data: { commissionPerDonor: subAgent.commissionPerDonor },
      });
    } catch (error: any) {
      console.error("[getMyCommissionRate] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * GET /sub-agent-account/bank-details
   * Returns ALL bank/UPI accounts the caller has added (empty array if none).
   */
  async listMyBankDetails(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res
          .status(401)
          .json({ success: false, message: "Not authenticated." });
      }

      const accounts = await subAgentBankDetailsService.listBankDetails(
        userId,
        req.requestId,
      );

      return res.status(200).json({ success: true, data: accounts });
    } catch (error: any) {
      console.error("[listMyBankDetails] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * POST /sub-agent-account/bank-details
   * Adds a NEW bank/UPI account. There is intentionally no PUT/PATCH
   * that edits an existing account's fields — once added, immutable.
   */
  async addMyBankDetails(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res
          .status(401)
          .json({ success: false, message: "Not authenticated." });
      }

      const payload = subAgentBankDetailsSchema.parse(req.body);

      const account = await subAgentBankDetailsService.createBankDetails(
        userId,
        payload,
        req.requestId,
      );

      return res.status(201).json({
        success: true,
        message: "Account added successfully.",
        data: account,
      });
    } catch (error: any) {
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[addMyBankDetails] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * PATCH /sub-agent-account/bank-details/:id/select
   * Marks one account as the one to receive commission/withdrawal payouts.
   */
  async selectMyBankDetails(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const userId = user?.userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "Not authenticated.",
        });
      }

      // Handle string | string[]
      const rawId = req.params.id;
      const id = Array.isArray(rawId) ? rawId[0] : rawId;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: "Bank account ID is required.",
        });
      }

      const account = await subAgentBankDetailsService.selectBankDetails(
        userId,
        id,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Account selected for withdrawal.",
        data: account,
      });
    } catch (error: any) {
      const statusCode = error.statusCode ?? 500;
      console.error("[selectMyBankDetails] error:", error);

      return res.status(statusCode).json({
        success: false,
        message: error.message,
      });
    }
  }
}

export const subAgentAccountController = new SubAgentAccountController();
