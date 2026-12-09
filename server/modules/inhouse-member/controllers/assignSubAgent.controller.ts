// server/modules/inhouse-member/controllers/assignSubAgent.controller.ts
//
// ADMIN endpoints for placing a Sub-Agent under an Agent.
// (Errors are handled by the global `errorHandler` — see
// inhouseMember.controller.ts.)
import type { Request, Response } from "express";
import { assignSubAgentService } from "../services/assignSubAgent.service";
import { assignSubAgentSchema } from "../validators/assignSubAgent.validator";

class AssignSubAgentController {
  /** GET /api/inhouse-members/assign-sub-agents/agents */
  async listAgents(_req: Request, res: Response) {
    const agents = await assignSubAgentService.listAssignableAgents();

    return res
      .status(200)
      .json({ success: true, count: agents.length, data: agents });
  }

  /** GET /api/inhouse-members/assign-sub-agents/sub-agents */
  async listSubAgents(_req: Request, res: Response) {
    const subAgents =
      await assignSubAgentService.listSubAgentsWithAssignment();

    return res
      .status(200)
      .json({ success: true, count: subAgents.length, data: subAgents });
  }

  /** POST /api/inhouse-members/assign-sub-agents */
  async assign(req: Request, res: Response) {
    const payload = assignSubAgentSchema.parse(req.body);

    const result = await assignSubAgentService.assignSubAgentToAgent(
      payload,
      req.requestId,
      req.user?.userId,
    );

    return res.status(200).json({
      success: true,
      message: result.alreadyAssigned
        ? "This Sub-Agent is already assigned to this Agent."
        : "Sub-Agent assigned to Agent successfully.",
      data: result,
    });
  }
}

export const assignSubAgentController = new AssignSubAgentController();