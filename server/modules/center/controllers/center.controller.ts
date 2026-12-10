// server/modules/center/controllers/center.controller.ts
//
// Thin HTTP layer: validate the request, call the service, send the response.
// There is no try/catch on purpose — Express 5 forwards anything thrown
// (validation errors, `centerErrors.*`, unexpected errors) to the global
// `errorHandler`, which builds the error response.
import type { Request, Response } from "express";
import { routeParam } from "../../../shared/utils/requestParams";
import { centerErrors } from "../errors/center.errors";
import { centerService } from "../services/center.service";
import {
  createCenterSchema,
  updateCenterSchema,
} from "../validators/center.validator";

class CenterController {
  async createCenter(req: Request, res: Response) {
    const payload = createCenterSchema.parse(req.body);
    const center = await centerService.createCenter(payload, req.requestId);

    return res.status(201).json({
      success: true,
      message: "Center created successfully.",
      data: center,
    });
  }

  /**
   * ADMIN gets full records (with pricing rules). Agents and Centers use the
   * list only to pick a center in the donor forms, so they get the trimmed
   * directory entries.
   */
  async getAllCenters(req: Request, res: Response) {
    const centers =
      req.user?.role === "ADMIN"
        ? await centerService.getAllCenters(true)
        : await centerService.getAllCenters(false);

    return res
      .status(200)
      .json({ success: true, count: centers.length, data: centers });
  }

  async getCenterById(req: Request, res: Response) {
    const center = await centerService.getCenterById(routeParam(req.params.id));
    if (!center) throw centerErrors.centerNotFound();

    return res.status(200).json({ success: true, data: center });
  }

  async updateCenter(req: Request, res: Response) {
    const payload = updateCenterSchema.parse(req.body);
    const center = await centerService.updateCenter(
      routeParam(req.params.id),
      payload,
      req.requestId,
    );

    return res.status(200).json({
      success: true,
      message: "Center updated successfully.",
      data: center,
    });
  }

  async approveCenter(req: Request, res: Response) {
    const center = await centerService.approveCenter(
      routeParam(req.params.id),
      req.requestId,
    );

    return res.status(200).json({
      success: true,
      message: "Center approved successfully.",
      data: center,
    });
  }

  async rejectCenter(req: Request, res: Response) {
    const center = await centerService.rejectCenter(
      routeParam(req.params.id),
      req.requestId,
    );

    return res.status(200).json({
      success: true,
      message: "Center rejected successfully.",
      data: center,
    });
  }

  async deleteCenter(req: Request, res: Response) {
    await centerService.deleteCenter(routeParam(req.params.id), req.requestId);

    return res
      .status(200)
      .json({ success: true, message: "Center deleted successfully." });
  }
}

export const centerController = new CenterController();