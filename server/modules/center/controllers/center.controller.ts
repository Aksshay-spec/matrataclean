//server/modules/center/controllers/center.controller.ts
import type { Request, Response } from "express";
import { ZodError } from "zod";
import {
  createCenterSchema,
  updateCenterSchema,
} from "../validators/center.validator";
import { centerService } from "../services/center.service";

class CenterController {
  async createCenter(req: Request, res: Response) {
    try {
      const payload = createCenterSchema.parse(req.body);
      const center = await centerService.createCenter(payload, req.requestId);
      return res.status(201).json({
        success: true,
        message: "Center created successfully.",
        data: center,
      });
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          success: false,
          message: "Validation failed.",
          errors: error.issues,
        });
      }
      console.error("[createCenter ERROR]", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getAllCenters(_req: Request, res: Response) {
    try {
      const centers = await centerService.getAllCenters();
      return res.status(200).json({
        success: true,
        count: centers.length,
        data: centers,
      });
    } catch (error: any) {
      console.error("[getAllCenters ERROR]", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getCenterById(req: Request, res: Response) {
    try {
      const centerId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const center = await centerService.getCenterById(centerId);
      if (!center) {
        return res
          .status(404)
          .json({ success: false, message: "Center not found." });
      }
      return res.status(200).json({ success: true, data: center });
    } catch (error: any) {
      console.error("[getCenterById ERROR]", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async updateCenter(req: Request, res: Response) {
    try {
      const centerId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const payload = updateCenterSchema.parse(req.body);
      const center = await centerService.updateCenter(
        centerId,
        payload,
        req.requestId,
      );
      return res.status(200).json({
        success: true,
        message: "Center updated successfully.",
        data: center,
      });
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          success: false,
          message: "Validation failed.",
          errors: error.issues,
        });
      }
      console.error("[updateCenter ERROR]", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async approveCenter(req: Request, res: Response) {
    try {
      const centerId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const center = await centerService.approveCenter(centerId, req.requestId);
      return res.status(200).json({
        success: true,
        message: "Center approved successfully.",
        data: center,
      });
    } catch (error: any) {
      console.error("[approveCenter ERROR]", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async rejectCenter(req: Request, res: Response) {
    try {
      const centerId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const center = await centerService.rejectCenter(centerId, req.requestId);
      return res.status(200).json({
        success: true,
        message: "Center rejected successfully.",
        data: center,
      });
    } catch (error: any) {
      console.error("[rejectCenter ERROR]", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async deleteCenter(req: Request, res: Response) {
    try {
      const centerId = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      await centerService.deleteCenter(centerId, req.requestId);
      return res
        .status(200)
        .json({ success: true, message: "Center deleted successfully." });
    } catch (error: any) {
      console.error("[deleteCenter ERROR]", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const centerController = new CenterController();
