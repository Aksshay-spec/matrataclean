// server/modules/requestDocument/services/requestDocumentUndertaking.service.ts
// Kept in its own file so the (very large) requestDocument.service.ts does
// not need to change. Mirrors generateAffidavitPdf() in that file.
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { REQUEST_DOCUMENT_EVENTS } from "../../../shared/logger/events/requestDocument.events";
import type { AffidavitLayout } from "../utils/generateDonorAffidavitPdf";
import { generateDonorUndertakingPdf } from "../utils/generateDonorUndertakingPdf";

export const requestDocumentUndertakingService = {
  async generateUndertakingPdf(
    id: string,
    requestId?: string,
    layout: AffidavitLayout = "full",
  ) {
    const documentRequest = await prisma.documentRequest.findUnique({
      where: { id },
      include: { donor: true },
    });

    if (!documentRequest) {
      throw new Error("Document request not found.");
    }
    // Same rule as the affidavit / main document: platform charge resolved
    // (paid, or deferred via credit) is enough, not only "COMPLETED".
    if (
      documentRequest.status !== "COMPLETED" &&
      !documentRequest.platformChargePaid &&
      !documentRequest.paidUsingCredit
    ) {
      throw new Error("This document request has not been completed yet.");
    }

    const buffer = await generateDonorUndertakingPdf(
      documentRequest.donor,
      layout,
    );

    await logger.logAudit({
      module: "REQUEST_DOCUMENT",
      event: REQUEST_DOCUMENT_EVENTS.DOWNLOAD_DOCUMENT,
      message: "Donor Undertaking PDF Downloaded",
      requestId,
      metadata: { documentRequestId: id },
    });

    return { buffer, donorName: documentRequest.donor.fullName };
  },
};