//server/modules/requestDocument/routes/requestDocument.routes.ts
import { Router } from "express";
import { requestDocumentController } from "../controllers/requestDocument.controller";
import { requestDocumentUndertakingController } from "../controllers/requestDocumentUndertaking.controller";
import { requestDocumentInvoiceController } from "../controllers/requestDocumentInvoice.controller";
import { authenticate } from "../../../middleware/authenticate";
import { uploadMiddleware } from "../../../shared/logger/middleware/upload.middleware";

const router = Router();

router.use(authenticate);

router.post("/verify-donor", requestDocumentController.verifyDonor);
router.post("/", requestDocumentController.createDocumentRequest);

// Admin review queue. Must come before "/:id" below.
router.get(
  "/admin/policy-documents/pending",
  requestDocumentController.getPendingPolicyDocuments,
);

router.get("/", requestDocumentController.getAllDocumentRequests);
router.get("/:id", requestDocumentController.getDocumentRequestById);

// Platform charge — the only Cashfree payment left in this flow
router.post(
  "/:id/platform-charge/initiate",
  requestDocumentController.initiatePlatformCharge,
);
router.post(
  "/:id/platform-charge/verify",
  requestDocumentController.confirmPlatformCharge,
);
// NEW — "Use Credit Limit" option on the pre-payment gate page.
router.post(
  "/:id/platform-charge/use-credit",
  requestDocumentController.useCreditForPlatformCharge,
);

// Center-uploaded document — NEW. Separate from the policy-document
// review flow below: no status gating, center can upload/re-upload
// freely. Must come before "/:id/policy-source" only in the sense that
// route order doesn't matter here since the paths don't overlap, but
// grouped together for readability.
router.post(
  "/:id/center-document",
  uploadMiddleware.single("centerDocument"),
  requestDocumentController.uploadCenterDocument,
);
router.get(
  "/:id/center-document/download",
  requestDocumentController.downloadCenterDocument,
);

// Policy source choice + self-uploaded document
router.post("/:id/policy-source", requestDocumentController.choosePolicySource);
router.post(
  "/:id/policy-document",
  uploadMiddleware.single("policyDocument"),
  requestDocumentController.uploadPolicyDocument,
);
router.patch(
  "/:id/policy-document/review",
  requestDocumentController.reviewPolicyDocument,
);

router.post(
  "/:id/policy/issue",
  requestDocumentController.issueInsurancePolicy,
);
router.post(
  "/:id/policy/refresh-status",
  requestDocumentController.refreshPolicyStatus,
);

router.patch(
  "/:id/complete",
  requestDocumentController.completeDocumentRequest,
);
router.get("/:id/download", requestDocumentController.downloadPdf);
// Donor's Affidavit — separate document, separate download.
router.get(
  "/:id/download/affidavit",
  requestDocumentController.downloadAffidavitPdf,
);
// Donor's Undertaking — viewed/downloaded together with the affidavit.
router.get(
  "/:id/download/undertaking",
  requestDocumentUndertakingController.downloadUndertakingPdf,
);

// Bills & Invoices — ART Bank invoice PDF (Matrata letterhead format).
router.get(
  "/:id/invoice",
  requestDocumentInvoiceController.downloadInvoicePdf,
);

router.get("/:id/payments", requestDocumentController.getPaymentHistory);

export default router;