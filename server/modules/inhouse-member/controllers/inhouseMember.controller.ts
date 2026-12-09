// server/modules/inhouse-member/controllers/inhouseMember.controller.ts
//
// ADMIN endpoints for Agents and Sub-Agents.
//
// Thin HTTP layer: validate the request, call the service, send the response.
// There is no try/catch on purpose — Express 5 forwards anything thrown
// (validation errors, `inhouseMemberErrors.*`, unexpected errors) to the
// global `errorHandler`, which builds the error response.
import type { Request, Response } from "express";
import { queryString, routeParam } from "../../../shared/utils/requestParams";
import { inhouseMemberErrors } from "../errors/inhouseMember.errors";
import { inhouseMemberService } from "../services/inhouseMember.service";
import type { InHouseMemberRole } from "../types/inhouseMember.types";
import {
  createInHouseMemberSchema,
  updateInHouseMemberSchema,
} from "../validators/inhouseMember.validator";

/** `?role=AGENT|SUB_AGENT` — anything else means "all roles". */
function parseRoleFilter(value: unknown): InHouseMemberRole | undefined {
  const role = queryString(value);
  return role === "AGENT" || role === "SUB_AGENT" ? role : undefined;
}

class InHouseMemberController {
  async createMember(req: Request, res: Response) {
    const payload = createInHouseMemberSchema.parse(req.body);

    // req.user is the decoded JWT -> { userId, role }
    const member = await inhouseMemberService.createMember(payload, {
      requestId: req.requestId,
      createdById: req.user?.userId,
    });

    return res.status(201).json({
      success: true,
      message: `${payload.role === "AGENT" ? "Agent" : "Sub-Agent"} created successfully.`,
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

  async getAllMembers(req: Request, res: Response) {
    const members = await inhouseMemberService.getAllMembers(
      parseRoleFilter(req.query.role),
    );

    return res
      .status(200)
      .json({ success: true, count: members.length, data: members });
  }

  async getMemberById(req: Request, res: Response) {
    const member = await inhouseMemberService.getMemberById(
      routeParam(req.params.id),
    );
    if (!member) throw inhouseMemberErrors.memberNotFound();

    return res.status(200).json({ success: true, data: member });
  }

  async updateMember(req: Request, res: Response) {
    const payload = updateInHouseMemberSchema.parse(req.body);

    const member = await inhouseMemberService.updateMember(
      routeParam(req.params.id),
      payload,
      req.requestId,
    );

    return res.status(200).json({
      success: true,
      message: "Member updated successfully.",
      data: member,
    });
  }
}

export const inhouseMemberController = new InHouseMemberController();