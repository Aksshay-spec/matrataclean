//server/modules/requestDocument/controllers/requestDocument.controller.ts
import type { Request, Response } from "express";
import {
  verifyDonorAadhaarSchema,
  createDocumentRequestSchema,
  initiateChargeSchema,
  choosePolicySourceSchema,
  reviewPolicyDocumentSchema,
  issueInsurancePolicySchema,
} from "../validators/requestDocument.validator";
import { requestDocumentService } from "../services/requestDocument.service";
import { verifyCashfreeWebhookSignature } from "../utils/cashfree";
import type { AffidavitLayout } from "../utils/generateDonorAffidavitPdf";

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:5173";

/**
 * Mirrors the frontend's `routeForResolvedRequest` in
 * DocumentPlatformCharge.tsx so the backend can send the browser straight
 * to the right step after a Cashfree return, without depending on the
 * frontend's own client-side redirect logic having a chance to run first.
 *
 * Policy charge is no longer collected from the center, so paying the
 * platform charge is the only step left — confirmPlatformCharge already
 * marks the request COMPLETED the instant the payment is confirmed, so
 * this only ever needs to choose between "still needs to pay" and
 * "done, go straight to the success page".
 */
function nextClientRoute(dr: { id: string; status: string }): string {
  const base = `/center/donor-requests/document/${dr.id}`;
  if (dr.status === "COMPLETED") return `${base}/success`;
  return `${base}/platform-charge`;
}

class RequestDocumentController {
  async verifyDonor(req: Request, res: Response) {
    try {
      const { aadhaarNumber } = verifyDonorAadhaarSchema.parse(req.body);
      const donor =
        await requestDocumentService.verifyDonorByAadhaar(aadhaarNumber);

      if (!donor) {
        return res.status(404).json({
          success: false,
          message: "No donor found with this Aadhaar number.",
        });
      }

      return res.status(200).json({ success: true, data: donor });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async createDocumentRequest(req: Request, res: Response) {
    try {
      const { donorId } = createDocumentRequestSchema.parse(req.body);

      const centerId = req.user!.userId;
      const requestedById = req.user!.userId;

      const documentRequest =
        await requestDocumentService.createDocumentRequest(
          centerId,
          requestedById,
          donorId,
          req.requestId,
        );

      return res.status(201).json({
        success: true,
        message: "Document request created successfully.",
        data: documentRequest,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async initiatePlatformCharge(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const { returnUrl } = initiateChargeSchema.parse(req.body ?? {});

      const result = await requestDocumentService.initiatePlatformCharge(
        id,
        req.requestId,
        returnUrl,
      );

      return res.status(200).json({ success: true, data: result });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async confirmPlatformCharge(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const documentRequest =
        await requestDocumentService.confirmPlatformCharge(id, req.requestId);

      return res.status(200).json({
        success: true,
        message: "Platform charge paid successfully.",
        data: documentRequest,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Public callback Cashfree redirects the user's browser to after payment
   * (see `returnUrl` in initiatePlatformCharge / the frontend's
   * requestDocumentService). This is a real top-level browser navigation,
   * not an XHR/fetch call from our SPA — so:
   *   - it must not sit behind `authenticate` (see routes file comment)
   *   - it must NEVER respond with raw JSON, since a browser will render
   *     that as a page. Every path out of this handler is an HTTP redirect
   *     to a frontend route, so the user only ever sees the React app.
   *
   * Payment status itself is still verified server-side against Cashfree's
   * API inside confirmPlatformCharge — this route does not trust anything
   * the browser/query string says about payment success.
   */
  async platformChargeReturn(req: Request, res: Response) {
    const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;

    if (!id) {
      return res.redirect(302, `${FRONTEND_URL}/center/donor-requests`);
    }

    const fallbackUrl = `${FRONTEND_URL}/center/donor-requests/document/${id}/platform-charge`;

    try {
      const documentRequest = await requestDocumentService.confirmPlatformCharge(
        id,
        req.requestId,
      );

      return res.redirect(
        302,
        `${FRONTEND_URL}${nextClientRoute(documentRequest)}`,
      );
    } catch (error) {
      // Payment not confirmed yet, order not found, Cashfree hiccup, etc.
      // Send the user back to the platform-charge page rather than a raw
      // error — its own on-mount effect will retry confirmPlatformCharge
      // and show a proper toast/UI state instead of a JSON blob.
      console.error("platformChargeReturn failed:", error);
      return res.redirect(302, fallbackUrl);
    }
  }

  /**
   * NEW — "Use Credit Limit" option on the pre-payment gate page.
   * CENTER-only: a center may only defer its own document requests.
   */
  async useCreditForPlatformCharge(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      if (req.user!.role !== "CENTER") {
        return res
          .status(403)
          .json({ success: false, message: "Not authorized." });
      }

      const documentRequest =
        await requestDocumentService.useCreditForPlatformCharge(
          id,
          req.user!.userId,
          req.requestId,
        );

      return res.status(200).json({
        success: true,
        message: "Platform charge will be paid using your credit limit.",
        data: documentRequest,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Called after the center chooses the PLATFORM policy source. Collects
   * nominee/PIN details and calls SafeTree API 1 + API 2 to actually
   * create the insurance proposal. No payment from the center required.
   */
  async issueInsurancePolicy(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const nominee = issueInsurancePolicySchema.parse(req.body);

      const documentRequest = await requestDocumentService.issueInsurancePolicy(
        id,
        nominee,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Insurance policy proposal created. Share the payment links with the donor.",
        data: documentRequest,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * Manual refresh button on the UI; the cron job calls the service
   * method of the same name directly (not through this route).
   */
  async refreshPolicyStatus(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const documentRequest =
        await requestDocumentService.refreshSafetreePolicyStatus(
          id,
          req.requestId,
        );

      return res.status(200).json({ success: true, data: documentRequest });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async cashfreeWebhook(req: Request, res: Response) {
    try {
      const signature = req.headers["x-webhook-signature"] as
        | string
        | undefined;
      const timestamp = req.headers["x-webhook-timestamp"] as
        | string
        | undefined;
      const rawBody = (req.body as Buffer).toString("utf8");

      if (!signature || !timestamp) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Missing webhook signature headers.",
          });
      }

      const isValid = verifyCashfreeWebhookSignature(
        rawBody,
        timestamp,
        signature,
      );
      if (!isValid) {
        return res
          .status(401)
          .json({ success: false, message: "Invalid webhook signature." });
      }

      const payload = JSON.parse(rawBody);
      await requestDocumentService.handleCashfreeWebhook(
        payload,
        req.requestId,
      );

      return res.status(200).json({ success: true });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async completeDocumentRequest(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const documentRequest =
        await requestDocumentService.completeDocumentRequest(id, req.requestId);

      return res.status(200).json({
        success: true,
        message: "Document request submitted successfully.",
        data: documentRequest,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getDocumentRequestById(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const documentRequest =
        await requestDocumentService.getDocumentRequestById(id);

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

  async getAllDocumentRequests(req: Request, res: Response) {
    try {
      const centerId =
        req.user!.role === "CENTER" ? req.user!.userId : undefined;

      const documentRequests =
        await requestDocumentService.getAllDocumentRequests(centerId);

      return res.status(200).json({
        success: true,
        count: documentRequests.length,
        data: documentRequests,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async downloadPdf(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const { buffer, donorName } = await requestDocumentService.generatePdf(
        id,
        req.requestId,
      );

      const safeFileName = donorName.trim().replace(/[^a-zA-Z0-9]+/g, "_");

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${safeFileName}.pdf"`,
      );
      return res.status(200).send(buffer);
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  // Separate endpoint for the Donor's Affidavit PDF — downloaded as its
  // own file alongside (not inside) the main document PDF above.
  //
  // Accepts an optional ?layout= query param controlling where the
  // affidavit's text starts on its first page: "full" (default), "half",
  // or "forty". See AFFIDAVIT_LAYOUT_START_RATIO in
  // generateDonorAffidavitPdf.ts for what each one means.
  async downloadAffidavitPdf(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const rawLayout = Array.isArray(req.query.layout)
        ? req.query.layout[0]
        : req.query.layout;
      const layout: AffidavitLayout =
        rawLayout === "half" || rawLayout === "forty" ? rawLayout : "full";

      const { buffer, donorName } =
        await requestDocumentService.generateAffidavitPdf(
          id,
          req.requestId,
          layout,
        );

      const safeFileName = donorName.trim().replace(/[^a-zA-Z0-9]+/g, "_");
      const layoutSuffix =
        layout === "full" ? "" : `_${layout === "half" ? "Half" : "40Percent"}`;

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${safeFileName}_Affidavit${layoutSuffix}.pdf"`,
      );
      return res.status(200).send(buffer);
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async choosePolicySource(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const { policySource } = choosePolicySourceSchema.parse(req.body);

      const documentRequest = await requestDocumentService.choosePolicySource(
        id,
        policySource,
        req.requestId,
      );

      return res.status(200).json({ success: true, data: documentRequest });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  // ─── Center-uploaded document — NEW ──────────────────────────────────
  async uploadCenterDocument(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const file = req.file;

      if (!file) {
        return res
          .status(400)
          .json({ success: false, message: "A file is required." });
      }

      const documentRequest =
        await requestDocumentService.uploadCenterDocument(
          id,
          req.user!.userId,
          file,
          req.requestId,
        );

      return res.status(200).json({
        success: true,
        message: "Document uploaded successfully.",
        data: documentRequest,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async downloadCenterDocument(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const { buffer, fileName, contentType } =
        await requestDocumentService.downloadCenterDocument(
          id,
          req.user!.userId,
          req.requestId,
        );

      res.setHeader("Content-Type", contentType);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${fileName.replace(/"/g, "")}"`,
      );
      return res.status(200).send(buffer);
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async uploadPolicyDocument(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const file = req.file;

      if (!file) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Policy document file is required.",
          });
      }

      const documentRequest = await requestDocumentService.uploadPolicyDocument(
        id,
        file,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Policy document submitted for review.",
        data: documentRequest,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async reviewPolicyDocument(req: Request, res: Response) {
    try {
      if (req.user!.role !== "ADMIN" && req.user!.role !== "AGENT") {
        return res
          .status(403)
          .json({ success: false, message: "Not authorized." });
      }

      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;
      const { status, policyId, remarks } = reviewPolicyDocumentSchema.parse(
        req.body,
      );

      const documentRequest = await requestDocumentService.reviewPolicyDocument(
        id,
        status,
        policyId,
        remarks,
        req.user!.userId,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: `Policy document ${status.toLowerCase()} successfully.`,
        data: documentRequest,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getPendingPolicyDocuments(req: Request, res: Response) {
    try {
      if (req.user!.role !== "ADMIN" && req.user!.role !== "AGENT") {
        return res
          .status(403)
          .json({ success: false, message: "Not authorized." });
      }

      const documentRequests =
        await requestDocumentService.getPendingPolicyDocuments();

      return res.status(200).json({
        success: true,
        count: documentRequests.length,
        data: documentRequests,
      });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  async getPaymentHistory(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const documentRequest = await requestDocumentService.getPaymentHistory(id);

      if (
        req.user!.role === "CENTER" &&
        documentRequest.centerId !== req.user!.userId
      ) {
        return res
          .status(403)
          .json({ success: false, message: "Not authorized." });
      }

      return res.status(200).json({ success: true, data: documentRequest });
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const requestDocumentController = new RequestDocumentController();