// server/modules/requestDocument/controllers/requestDocumentUndertaking.controller.ts
import type { Request, Response } from "express";
import { requestDocumentUndertakingService } from "../services/requestDocumentUndertaking.service";
import type { AffidavitLayout } from "../utils/generateDonorAffidavitPdf";

export const requestDocumentUndertakingController = {
  // GET /request-documents/:id/download/undertaking?layout=full|half|forty
  // Same ?layout= values and meaning as the affidavit endpoint.
  async downloadUndertakingPdf(req: Request, res: Response) {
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
        await requestDocumentUndertakingService.generateUndertakingPdf(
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
        `attachment; filename="${safeFileName}_Undertaking${layoutSuffix}.pdf"`,
      );
      return res.status(200).send(buffer);
    } catch (error: any) {
      return res.status(500).json({ success: false, message: error.message });
    }
  },
};