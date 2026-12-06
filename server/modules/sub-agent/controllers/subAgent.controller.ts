// server/modules/sub-agent/controllers/subAgent.controller.ts
import type { Request, Response } from "express";

import {
  createSubAgentSchema,
  updateSubAgentSchema,
} from "../validators/subAgent.validator";
import { subAgentService } from "../services/subAgent.service";

class SubAgentController {
  async createSubAgent(req: Request, res: Response) {
    try {
      const payload = createSubAgentSchema.parse(req.body);
      const subAgent = await subAgentService.createSubAgent(
        payload,
        req.requestId,
      );

      return res.status(201).json({
        success: true,
        message: "Sub-Agent created successfully.",
        data: subAgent,
      });
    } catch (error: any) {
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
      console.error("[createSubAgent] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Existence-only email/phone check, safe for any authenticated role,
   * used before submit to give inline "already exists" feedback.
   */
  async checkContactExists(req: Request, res: Response) {
    try {
      const email =
        typeof req.query.email === "string" ? req.query.email : undefined;
      const phoneNumber =
        typeof req.query.phoneNumber === "string"
          ? req.query.phoneNumber
          : undefined;

      const exists = await subAgentService.checkContactExists(
        email,
        phoneNumber,
      );

      return res.status(200).json({ success: true, data: { exists } });
    } catch (error: any) {
      console.error("[checkContactExists] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * ADMIN — get every sub-agent in the system.
   */
  async getAllSubAgents(_req: Request, res: Response) {
    try {
      const subAgents = await subAgentService.getAllSubAgents();

      return res.status(200).json({
        success: true,
        count: subAgents.length,
        data: subAgents,
      });
    } catch (error: any) {
      console.error("[getAllSubAgents] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getSubAgentById(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const subAgent = await subAgentService.getSubAgentById(id);

      if (!subAgent) {
        return res.status(404).json({
          success: false,
          message: "Sub-Agent not found.",
        });
      }

      return res.status(200).json({ success: true, data: subAgent });
    } catch (error: any) {
      console.error("[getSubAgentById] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateSubAgent(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const payload = updateSubAgentSchema.parse(req.body);

      const subAgent = await subAgentService.updateSubAgent(
        id,
        payload,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Sub-Agent updated successfully.",
        data: subAgent,
      });
    } catch (error: any) {
      if (error.message === "SUB_AGENT_NOT_FOUND") {
        return res.status(404).json({
          success: false,
          message: "Sub-Agent not found.",
        });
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
      console.error("[updateSubAgent] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getMe(req: Request, res: Response) {
    try {
      // Same shape donor.controller.ts reads: authenticate sets
      // req.user = decoded AuthTokenPayload with a `userId` field.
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

      return res.status(200).json({ success: true, data: subAgent });
    } catch (error: any) {
      console.error("[getMe] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const subAgentController = new SubAgentController();
