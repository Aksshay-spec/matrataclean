// server/modules/inhouse-member/controllers/inhouseMember.controller.ts
import type { Request, Response } from "express";

import {
  createInHouseMemberSchema,
  updateInHouseMemberSchema,
} from "../validators/inhouseMember.validator";
import { inhouseMemberService } from "../services/inhouseMember.service";
import type { InHouseMemberRole } from "../types/inhouseMember.types";

/**
 * `AuthTokenPayload` (defined in the auth module) doesn't declare an `id`
 * field in its type, even though the actual decoded JWT carries one at
 * runtime. Rather than touch the shared auth types/middleware, we read it
 * here through a local cast so this module compiles cleanly.
 */
function getUserId(req: Request): string {
  return (req.user as unknown as { id: string }).id;
}

class InHouseMemberController {
  async createMember(req: Request, res: Response) {
    try {
      const payload = createInHouseMemberSchema.parse(req.body);
      const member = await inhouseMemberService.createMember(
        payload,
        req.requestId,
        getUserId(req),
      );

      return res.status(201).json({
        success: true,
        message: `${payload.role === "AGENT" ? "Agent" : "Sub-Agent"} created successfully.`,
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
      console.error("[createMember] error:", error);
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

  async getAllMembers(req: Request, res: Response) {
    try {
      const roleParam =
        typeof req.query.role === "string" ? req.query.role : undefined;
      const role: InHouseMemberRole | undefined =
        roleParam === "AGENT" || roleParam === "SUB_AGENT"
          ? roleParam
          : undefined;

      const members = await inhouseMemberService.getAllMembers(role);

      return res.status(200).json({
        success: true,
        count: members.length,
        data: members,
      });
    } catch (error: any) {
      console.error("[getAllMembers] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getMemberById(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const member = await inhouseMemberService.getMemberById(id);

      if (!member) {
        return res.status(404).json({
          success: false,
          message: "Member not found.",
        });
      }

      return res.status(200).json({ success: true, data: member });
    } catch (error: any) {
      console.error("[getMemberById] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateMember(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const payload = updateInHouseMemberSchema.parse(req.body);

      const member = await inhouseMemberService.updateMember(
        id,
        payload,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Member updated successfully.",
        data: member,
      });
    } catch (error: any) {
      if (error.message === "MEMBER_NOT_FOUND") {
        return res.status(404).json({
          success: false,
          message: "Member not found.",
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
      console.error("[updateMember] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const inhouseMemberController = new InHouseMemberController();