// server/modules/donorRequest/controllers/donorRequest.controller.ts
import type { Request, Response } from "express";
import {
  createDonorRequestSchema,
  updateDonorRequestSchema,
  updateRequestStatusSchema,
  bulkAssignSubAgentSchema,
} from "../validators/donorRequest.validator";
import { donorRequestService } from "../services/donorRequest.service";
import { prisma } from "../../../config/db";

class DonorRequestController {
  async createDonorRequest(req: Request, res: Response) {
    try {
      const payload = createDonorRequestSchema.parse(req.body);
      const centerId = req.user!.userId;
      const requestedById = req.user!.userId;

      const request = await donorRequestService.createDonorRequest(
        centerId,
        requestedById,
        payload,
        req.requestId,
      );

      return res.status(201).json({
        success: true,
        message: "Donor request created successfully.",
        data: request,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getAllDonorRequests(req: Request, res: Response) {
    try {
      const centerId =
        req.user!.role === "CENTER" ? req.user!.userId : undefined;
      const subAgentId =
        req.user!.role === "SUB_AGENT" ? req.user!.userId : undefined;

      const requests = await donorRequestService.getAllDonorRequests(
        centerId,
        subAgentId,
      );

      return res.status(200).json({
        success: true,
        count: requests.length,
        data: requests,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getSubAgents(req: Request, res: Response) {
    try {
      const state =
        typeof req.query.state === "string" && req.query.state.trim()
          ? req.query.state.trim()
          : undefined;
      const city =
        typeof req.query.city === "string" && req.query.city.trim()
          ? req.query.city.trim()
          : undefined;

      const subAgents = await donorRequestService.listSubAgents(state, city);
      return res.status(200).json({ success: true, data: subAgents });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getDonorRequestById(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const request = await donorRequestService.getDonorRequestById(id);

      if (!request) {
        return res
          .status(404)
          .json({ success: false, message: "Donor request not found." });
      }

      return res.status(200).json({ success: true, data: request });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateDonorRequest(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const payload = updateDonorRequestSchema.parse(req.body);

      const request = await donorRequestService.updateDonorRequest(
        id,
        payload,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Donor request updated successfully.",
        data: request,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getEligibleDonors(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const query =
        typeof req.query.query === "string" ? req.query.query.trim() : "";

      const request = await donorRequestService.getDonorRequestById(id);
      if (!request) {
        return res
          .status(404)
          .json({ success: false, message: "Donor request not found." });
      }
      if (!request.bloodGroup) {
        return res.status(400).json({
          success: false,
          message:
            "This request has no blood group criteria to match donors against.",
        });
      }

      const donors = await donorRequestService.searchDonorsForBloodGroup(
        request.bloodGroup,
        query,
      );

      return res.status(200).json({ success: true, data: donors });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateRequestStatus(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const { status, remarks, donorId, bankId } =
        updateRequestStatusSchema.parse(req.body);

      // NEW — "approved by this bank". Only an ADMIN approving a request can
      // attribute it to a bank; "MATRATA" / missing = Matrata (null).
      let approvedBankId: string | null = null;
      if (
        status === "APPROVED" &&
        req.user?.role === "ADMIN" &&
        bankId &&
        bankId !== "MATRATA"
      ) {
        const bank = await prisma.user.findFirst({
          where: { id: bankId, role: "BANK" },
          select: { id: true },
        });
        if (!bank) throw new Error("Selected bank was not found.");
        approvedBankId = bank.id;
      }

      const request = await donorRequestService.updateRequestStatus(
        id,
        status,
        req.user?.userId,
        remarks,
        donorId,
        req.requestId,
        approvedBankId,
      );

      return res.status(200).json({
        success: true,
        message: "Donor request status updated successfully.",
        data: request,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getUnassignedForSubAgent(req: Request, res: Response) {
    try {
      const bloodGroup =
        typeof req.query.bloodGroup === "string" && req.query.bloodGroup.trim()
          ? req.query.bloodGroup.trim()
          : undefined;
      const state =
        typeof req.query.state === "string" && req.query.state.trim()
          ? req.query.state.trim()
          : undefined;
      const city =
        typeof req.query.city === "string" && req.query.city.trim()
          ? req.query.city.trim()
          : undefined;

      const requests =
        await donorRequestService.getUnassignedRequestsForSubAgentAssignment({
          bloodGroup,
          state,
          city,
        });

      return res.status(200).json({ success: true, data: requests });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  // Every request in requestIds gets assigned to every sub-agent in
  // subAgentIds. This is the only sub-agent assignment path — the
  // dedicated Assign Sub-Agent page drives it.
  async bulkAssignSubAgent(req: Request, res: Response) {
    try {
      const { requestIds, subAgentIds } = bulkAssignSubAgentSchema.parse(
        req.body,
      );

      const requests = await donorRequestService.bulkAssignSubAgent(
        requestIds,
        subAgentIds,
        req.user?.userId,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Sub-agent(s) assigned to selected requests successfully.",
        data: requests,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const donorRequestController = new DonorRequestController();