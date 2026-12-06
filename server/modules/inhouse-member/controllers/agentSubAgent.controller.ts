// server/modules/inhouse-member/controllers/agentSubAgent.controller.ts
import type { Request, Response } from "express";

import {
  createSubAgentByAgentSchema,
  updateInHouseMemberSchema,
} from "../validators/inhouseMember.validator";
import { inhouseMemberService } from "../services/inhouseMember.service";

/**
 * The decoded JWT payload (AuthTokenPayload) only carries `userId`, not
 * `id` — see server/modules/auth/types/auth.types.ts. Reading `.id` here
 * previously returned `undefined`, which meant every "for this agent"
 * query below (`assignedAgentId: agentId`) silently received
 * `assignedAgentId: undefined`. Prisma treats an `undefined` filter value
 * as "no filter applied" rather than "match null", so those queries were
 * returning every Sub-Agent in the system instead of just this Agent's
 * own. Reading `.userId` (the field that's actually on the token) fixes
 * the scoping.
 */
function getUserId(req: Request): string {
  return (req.user as unknown as { userId: string }).userId;
}

class AgentSubAgentController {
  async createSubAgent(req: Request, res: Response) {
    try {
      const parsed = createSubAgentByAgentSchema.parse(req.body);
      const payload = { ...parsed, role: "SUB_AGENT" as const };
      const agentId = getUserId(req);

      // NEW — `assignedAgentId` passed through as the same id as
      // `createdById` here: an Agent creating their own Sub-Agent
      // immediately and permanently owns them. See
      // inhouseMemberService.createMember's comment for why this is a
      // separate parameter from createdById.
      const member = await inhouseMemberService.createMember(
        payload,
        req.requestId,
        agentId,
        agentId,
      );

      return res.status(201).json({
        success: true,
        message: "Sub-Agent created successfully.",
        data: member,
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

  async checkContactExists(req: Request, res: Response) {
    try {
      const email =
        typeof req.query.email === "string" ? req.query.email : undefined;
      const phoneNumber =
        typeof req.query.phoneNumber === "string"
          ? req.query.phoneNumber
          : undefined;

      const exists = await inhouseMemberService.checkContactExists(
        email,
        phoneNumber,
      );

      return res.status(200).json({ success: true, data: { exists } });
    } catch (error: any) {
      console.error("[checkContactExists] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getMySubAgents(req: Request, res: Response) {
    try {
      const agentId = getUserId(req);
      // TEMP DEBUG — remove once confirmed working. If agentId prints as
      // undefined here, req.user isn't shaped the way we expect and the
      // Prisma filter is being skipped (see comment on getUserId above).
      console.log("[getMySubAgents] logged-in agentId:", agentId);

      const members = await inhouseMemberService.getSubAgentsForAgent(
        agentId,
      );
      console.log(
        "[getMySubAgents] returned count:",
        members.length,
        "assignedAgentIds:",
        members.map((m: any) => m.assignedAgentId),
      );

      return res.status(200).json({
        success: true,
        count: members.length,
        data: members,
      });
    } catch (error: any) {
      console.error("[getMySubAgents] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getSubAgentById(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const member = await inhouseMemberService.getSubAgentByIdForAgent(
        getUserId(req),
        id,
      );

      if (!member) {
        return res.status(404).json({
          success: false,
          message: "Sub-Agent not found.",
        });
      }

      return res.status(200).json({ success: true, data: member });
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
      const payload = updateInHouseMemberSchema.parse(req.body);

      const member = await inhouseMemberService.updateSubAgentForAgent(
        getUserId(req),
        id,
        payload,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Sub-Agent updated successfully.",
        data: member,
      });
    } catch (error: any) {
      if (error.message === "MEMBER_NOT_FOUND") {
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
}

export const agentSubAgentController = new AgentSubAgentController();