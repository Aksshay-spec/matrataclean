// server/modules/requestDocument/controllers/requestDocumentInvoice.controller.ts
import type { Request, Response } from "express";
import { buildInvoice } from "../../../shared/notification/invoice/buildInvoice";

export const requestDocumentInvoiceController = {
  // GET /request-documents/:id/invoice
  // Streams the ART Bank invoice (Matrata letterhead + logo watermark) as a
  // PDF. ADMIN can fetch any invoice; a CENTER only its own.
  async downloadInvoicePdf(req: Request, res: Response) {
    try {
      const id = Array.isArray(req.params.id)
        ? req.params.id[0]
        : req.params.id;

      const role = req.user!.role;
      if (role !== "ADMIN" && role !== "CENTER") {
        return res
          .status(403)
          .json({ success: false, message: "Not authorized." });
      }

      const invoice = await buildInvoice(id, "PLATFORM");

      // Same ownership rule as getPaymentHistory: for CENTER users the
      // token userId is the centerId.
      if (role === "CENTER" && invoice.centerId !== req.user!.userId) {
        return res
          .status(403)
          .json({ success: false, message: "Not authorized." });
      }

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${invoice.filename}"`,
      );
      return res.status(200).send(invoice.buffer);
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },
};