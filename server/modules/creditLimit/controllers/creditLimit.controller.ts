//server/modules/creditLimit/controllers/creditLimit.controller.ts
import type { Request, Response } from "express";
import { ZodError } from "zod";
import { creditLimitStatusQuerySchema } from "../validators/creditLimit.validator";
import { creditLimitService } from "../services/creditLimit.service";

class CreditLimitController {
  async getStatus(req: Request, res: Response) {
    try {
      const { centerId: queryCenterId } = creditLimitStatusQuerySchema.parse(
        req.query,
      );

      // Center and its mirrored User row share the same id (see
      // CenterService.createCenter). FIXED — the authenticate middleware
      // (server/middleware/authenticate.ts) populates req.user from the
      // JWT as `{ userId, role }`, not `{ id, role }`. Reading
      // `authUser.id` here always came back undefined, so this route
      // fell into the 401 branch on every single call regardless of
      // whether the caller was logged in — silently breaking the credit
      // limit check on the frontend (which fails open on any error).
      const authUser = req.user;
      if (!authUser?.userId) {
        return res.status(401).json({
          success: false,
          message: "Unauthorized.",
        });
      }

      // A CENTER can only ever check its own status. Only an ADMIN may
      // pass ?centerId= to look up a specific center (e.g. from a
      // center-management dashboard).
      let centerId: string = authUser.userId;
      if (queryCenterId) {
        if (authUser.role !== "ADMIN") {
          return res.status(403).json({
            success: false,
            message: "You are not allowed to view another center's status.",
          });
        }
        centerId = queryCenterId;
      }

      const status = await creditLimitService.getStatus(
        centerId,
        req.requestId,
      );
      return res.status(200).json({ success: true, data: status });
    } catch (error: any) {
      if (error instanceof ZodError) {
        return res.status(400).json({
          success: false,
          message: "Validation failed.",
          errors: error.issues,
        });
      }
      console.error("[getCreditLimitStatus ERROR]", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const creditLimitController = new CreditLimitController();