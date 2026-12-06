// server/modules/agent/controllers/agent.controller.ts
import type { Request, Response } from "express";

import {
  createAgentSchema,
  updateAgentSchema,
} from "../validators/agent.validator";
import { agentService } from "../services/agent.service";

class AgentController {
  async createAgent(req: Request, res: Response) {
    try {
      const payload = createAgentSchema.parse(req.body);
      const agent = await agentService.createAgent(payload, req.requestId);

      return res.status(201).json({
        success: true,
        message: "Agent created successfully.",
        data: agent,
      });
    } catch (error: any) {
      if (error.message === "CONTACT_ALREADY_EXISTS") {
        return res.status(409).json({
          success: false,
          message:
            "An account with this email or phone number already exists.",
        });
      }
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[createAgent] error:", error);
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

      const exists = await agentService.checkContactExists(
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
   * ADMIN — get every agent in the system.
   */
  async getAllAgents(_req: Request, res: Response) {
    try {
      const agents = await agentService.getAllAgents();

      return res.status(200).json({
        success: true,
        count: agents.length,
        data: agents,
      });
    } catch (error: any) {
      console.error("[getAllAgents] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getAgentById(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const agent = await agentService.getAgentById(id);

      if (!agent) {
        return res.status(404).json({
          success: false,
          message: "Agent not found.",
        });
      }

      return res.status(200).json({ success: true, data: agent });
    } catch (error: any) {
      console.error("[getAgentById] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateAgent(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const payload = updateAgentSchema.parse(req.body);

      const agent = await agentService.updateAgent(
        id,
        payload,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Agent updated successfully.",
        data: agent,
      });
    } catch (error: any) {
      if (error.message === "AGENT_NOT_FOUND") {
        return res.status(404).json({
          success: false,
          message: "Agent not found.",
        });
      }
      if (error.message === "CONTACT_ALREADY_EXISTS") {
        return res.status(409).json({
          success: false,
          message:
            "An account with this email or phone number already exists.",
        });
      }
      console.error("[updateAgent] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const agentController = new AgentController();