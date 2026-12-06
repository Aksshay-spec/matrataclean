// server/modules/donor/controllers/agentSubAgentDonor.controller.ts
import type { Request, Response } from "express";

import { updateSubAgentDonorCallStatusSchema } from "../validators/subAgentDonor.validator";
import { subAgentAddDonorService } from "../services/subagentAddDonor.service";

class AgentSubAgentDonorController {
  /**
   * AGENT — donors added by THIS agent's own sub-agents only (for call
   * follow-up). Previously called subAgentAddDonorService.getForAgent()
   * with no arguments at all, which returned every SubAgentDonor row in
   * the system regardless of who was logged in. Now scoped by the
   * logged-in agent's id, same as the /agent/sub-agents list.
   */
  async getForAgent(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      if (!user?.userId) {
        return res
          .status(401)
          .json({ success: false, message: "Not authenticated." });
      }

      const donors = await subAgentAddDonorService.getForAgent(user.userId);

      return res.status(200).json({
        success: true,
        count: donors.length,
        data: donors,
      });
    } catch (error: any) {
      console.error("[getForAgent] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /** AGENT — mark a donor's call status (one-way: CALL_DONE -> FOLLOW_UP). */
  async updateCallStatus(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const { status } = updateSubAgentDonorCallStatusSchema.parse(req.body);
      const user = (req as any).user;

      if (!user?.userId) {
        return res
          .status(401)
          .json({ success: false, message: "Not authenticated." });
      }

      const donor = await subAgentAddDonorService.updateCallStatus(
        id,
        status,
        user.userId,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Call status updated successfully.",
        data: donor,
      });
    } catch (error: any) {
      if (error.message === "SUB_AGENT_DONOR_NOT_FOUND") {
        return res.status(404).json({
          success: false,
          message: "Donor not found.",
        });
      }
      if (error.message === "INVALID_CALL_STATUS_TRANSITION") {
        return res.status(409).json({
          success: false,
          message:
            "Invalid status change. Status can only move forward: unmarked → Call Done → Follow-up.",
        });
      }
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[updateCallStatus] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const agentSubAgentDonorController = new AgentSubAgentDonorController();