// server/modules/inhouse-member/controllers/agentSubAgent.controller.ts
//
// AGENT endpoints: an Agent managing their OWN Sub-Agents.
// (Errors are handled by the global `errorHandler` — see
// inhouseMember.controller.ts.)
import type { Request, Response } from "express";
import { queryString, routeParam } from "../../../shared/utils/requestParams";
import { inhouseMemberErrors } from "../errors/inhouseMember.errors";
import { agentSubAgentService } from "../services/agentSubAgent.service";
import { inhouseMemberService } from "../services/inhouseMember.service";
import {
  createSubAgentByAgentSchema,
  updateInHouseMemberSchema,
} from "../validators/inhouseMember.validator";

/** The logged-in Agent's id (`authenticate` guarantees `req.user` exists). */
function currentAgentId(req: Request): string {
  return req.user!.userId;
}

class AgentSubAgentController {
  async createSubAgent(req: Request, res: Response) {
    const payload = createSubAgentByAgentSchema.parse(req.body);

    const member = await agentSubAgentService.createSubAgent(
      currentAgentId(req),
      payload,
      req.requestId,
    );

    return res.status(201).json({
      success: true,
      message: "Sub-Agent created successfully.",
      data: member,
    });
  }

  async checkContactExists(req: Request, res: Response) {
    const exists = await inhouseMemberService.checkContactExists(
      queryString(req.query.email),
      queryString(req.query.phoneNumber),
    );

    return res.status(200).json({ success: true, data: { exists } });
  }

  async getMySubAgents(req: Request, res: Response) {
    const members = await agentSubAgentService.listSubAgents(
      currentAgentId(req),
    );

    return res
      .status(200)
      .json({ success: true, count: members.length, data: members });
  }

  async getSubAgentById(req: Request, res: Response) {
    const member = await agentSubAgentService.getSubAgent(
      currentAgentId(req),
      routeParam(req.params.id),
    );
    if (!member) throw inhouseMemberErrors.subAgentNotFound();

    return res.status(200).json({ success: true, data: member });
  }

  async updateSubAgent(req: Request, res: Response) {
    const payload = updateInHouseMemberSchema.parse(req.body);

    const member = await agentSubAgentService.updateSubAgent(
      currentAgentId(req),
      routeParam(req.params.id),
      payload,
      req.requestId,
    );

    return res.status(200).json({
      success: true,
      message: "Sub-Agent updated successfully.",
      data: member,
    });
  }
}

export const agentSubAgentController = new AgentSubAgentController();