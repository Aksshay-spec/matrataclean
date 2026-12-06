// server/modules/donor/controllers/subagentAddDonor.controller.ts
import type { Request, Response } from "express";

import { createSubAgentDonorSchema } from "../validators/subAgentDonor.validator";
import { subAgentAddDonorService } from "../services/subagentAddDonor.service";
import { prisma } from "../../../config/db";

/** Same pattern as donor.controller.ts's getCenterIdFromRequest. */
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

class SubAgentAddDonorController {
  async create(req: Request, res: Response) {
    try {
      const payload = createSubAgentDonorSchema.parse(req.body);
      const user = (req as any).user;

      if (!user?.userId) {
        return res
          .status(401)
          .json({ success: false, message: "Not authenticated." });
      }

      const donor = await subAgentAddDonorService.createSubAgentDonor(
        payload,
        user.userId,
        req.requestId,
      );

      return res.status(201).json({
        success: true,
        message: "Donor added successfully.",
        data: donor,
      });
    } catch (error: any) {
      if (error.message === "DONOR_REQUEST_NOT_FOUND") {
        return res.status(404).json({
          success: false,
          message: "Donor request not found.",
        });
      }
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[createSubAgentDonor] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /** SUB_AGENT — donors they personally added. */
  async getMine(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      if (!user?.userId) {
        return res
          .status(401)
          .json({ success: false, message: "Not authenticated." });
      }

      const donors = await subAgentAddDonorService.getBySubAgentId(
        user.userId,
      );

      return res.status(200).json({
        success: true,
        count: donors.length,
        data: donors,
      });
    } catch (error: any) {
      console.error("[getMySubAgentDonors] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /** ADMIN — every sub-agent-added donor. */
  async getAll(_req: Request, res: Response) {
    try {
      const donors = await subAgentAddDonorService.getAll();

      return res.status(200).json({
        success: true,
        count: donors.length,
        data: donors,
      });
    } catch (error: any) {
      console.error("[getAllSubAgentDonors] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /** CENTER — sub-agent donors for this center's own requests. */
  async getForCenter(req: Request, res: Response) {
    try {
      const centerId = await getCenterIdFromRequest(req);

      if (!centerId) {
        return res.status(403).json({
          success: false,
          message: "No center context found for this user.",
        });
      }

      const donors = await subAgentAddDonorService.getByCenterId(centerId);

      return res.status(200).json({
        success: true,
        count: donors.length,
        data: donors,
      });
    } catch (error: any) {
      console.error("[getSubAgentDonorsForCenter] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const subAgentAddDonorController = new SubAgentAddDonorController();