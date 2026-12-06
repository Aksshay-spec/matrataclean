// server/modules/policyCharge/controllers/policyCharge.controller.ts
import type { Request, Response } from "express";
import { policyChargeNomineeSchema } from "../validators/policyCharge.validator";
import { policyChargeService } from "../services/policyCharge.service";

// NOTE: kept as a standalone function, not a class method. Routes call
// these controller methods unbound (e.g.
// `router.get(path, policyChargeController.getX)`), so `this` is
// undefined at call time — any `this.xyz(...)` inside these methods
// throws and gets swallowed by the try/catch below, surfacing as a
// generic 500. Every other controller in this codebase avoids `this`
// for the same reason.
function getIdParam(req: Request): string {
  return Array.isArray(req.params.id)
    ? req.params.id[0]
    : (req.params.id as string);
}

class PolicyChargeController {
  async getPolicyPayments(_req: Request, res: Response) {
    try {
      const requests = await policyChargeService.getPolicyPayments();

      return res.status(200).json({
        success: true,
        count: requests.length,
        data: requests,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getDocumentRequestForPayment(req: Request, res: Response) {
    try {
      const documentRequest =
        await policyChargeService.getDocumentRequestForPayment(
          getIdParam(req),
        );

      if (!documentRequest) {
        return res
          .status(404)
          .json({ success: false, message: "Document request not found." });
      }

      return res.status(200).json({ success: true, data: documentRequest });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Admin submits the nominee form -> creates the SafeTree policy
   * proposal and returns the Health/Life payment links. Does not mark
   * the charge paid yet (see refreshPolicyChargeStatus below).
   */
  async initiatePolicyCharge(req: Request, res: Response) {
    try {
      const nominee = policyChargeNomineeSchema.parse(req.body);

      const documentRequest = await policyChargeService.initiatePolicyCharge(
        getIdParam(req),
        nominee,
        req.user!.userId,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message:
          "Policy proposal created. Share the payment links with the donor.",
        data: documentRequest,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Admin-triggered manual refresh of SafeTree's policy/payment status
   * (API 3 / get_policy_info) — same call the cron job makes on a
   * schedule, exposed here for an on-demand "Refresh Status" button.
   */
  async refreshPolicyChargeStatus(req: Request, res: Response) {
    try {
      const documentRequest =
        await policyChargeService.refreshPolicyChargeStatus(
          getIdParam(req),
          req.requestId,
        );

      return res.status(200).json({
        success: true,
        message: "Policy charge status refreshed.",
        data: documentRequest,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const policyChargeController = new PolicyChargeController();