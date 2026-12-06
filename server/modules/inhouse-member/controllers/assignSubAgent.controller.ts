// server/modules/inhouse-member/controllers/assignSubAgent.controller.ts
import type { Request, Response } from "express";

import { assignSubAgentSchema } from "../validators/assignSubAgent.validator";
import { assignSubAgentService } from "../services/assignSubAgent.service";

/**
 * The decoded JWT payload (AuthTokenPayload) only carries `userId`, not
 * `id` — see server/modules/auth/types/auth.types.ts. Reading `.id` here
 * previously returned `undefined`, so every assignment was being logged
 * with an undefined `actingAdminId`. Reading `.userId` (the field that's
 * actually on the token) fixes it.
 */
function getUserId(req: Request): string {
  return (req.user as unknown as { userId: string }).userId;
}

class AssignSubAgentController {
  /** GET /api/inhouse-members/assign-sub-agents/agents */
  async listAgents(_req: Request, res: Response) {
    try {
      const agents = await assignSubAgentService.listAssignableAgents();
      return res.status(200).json({
        success: true,
        count: agents.length,
        data: agents,
      });
    } catch (error: any) {
      console.error("[listAgents] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /** GET /api/inhouse-members/assign-sub-agents/sub-agents */
  async listSubAgents(_req: Request, res: Response) {
    try {
      const subAgents =
        await assignSubAgentService.listSubAgentsWithAssignment();
      return res.status(200).json({
        success: true,
        count: subAgents.length,
        data: subAgents,
      });
    } catch (error: any) {
      console.error("[listSubAgents] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /** POST /api/inhouse-members/assign-sub-agents */
  async assign(req: Request, res: Response) {
    try {
      const payload = assignSubAgentSchema.parse(req.body);

      const result = await assignSubAgentService.assignSubAgentToAgent(
        payload,
        req.requestId,
        getUserId(req),
      );

      return res.status(200).json({
        success: true,
        message: (result as any).alreadyAssigned
          ? "This Sub-Agent is already assigned to this Agent."
          : "Sub-Agent assigned to Agent successfully.",
        data: result,
      });
    } catch (error: any) {
      if (error.message === "SUB_AGENT_NOT_FOUND") {
        return res.status(404).json({
          success: false,
          message: "Sub-Agent not found.",
        });
      }
      if (error.message === "AGENT_NOT_FOUND") {
        return res.status(404).json({
          success: false,
          message: "Agent not found.",
        });
      }
      if (error.message === "ALREADY_ASSIGNED_TO_ANOTHER_AGENT") {
        return res.status(409).json({
          success: false,
          message:
            "This Sub-Agent is already assigned to a different Agent and cannot be reassigned.",
        });
      }
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[assign] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const assignSubAgentController = new AssignSubAgentController();