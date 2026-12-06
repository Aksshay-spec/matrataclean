// server/modules/policyCharge/routes/policyCharge.routes.ts
import { Router } from "express";
import { policyChargeController } from "../controllers/policyCharge.controller";
import { authenticate } from "../../../middleware/authenticate";

const router = Router();

router.use(authenticate);

// Admin "Policy Payments" page — same rows as the Donor Requests tab,
// each with its linked DocumentRequest's real SafeTree-reported
// policy-charge payment status.
router.get("/", policyChargeController.getPolicyPayments);

// "Pay Policy Charge" nominee-form page — loads the DocumentRequest
// (current proposal / payment links / status, if any).
router.get(
  "/document-request/:id",
  policyChargeController.getDocumentRequestForPayment,
);

// Admin submits the nominee form -> SafeTree API 1 + API 2 are called,
// Health/Life payment links are generated and stored.
router.post("/:id/pay", policyChargeController.initiatePolicyCharge);

// Admin (or the cron job, via the service directly) manually refreshes
// SafeTree's payment/policy status (API 3) for one request.
router.post(
  "/:id/refresh-status",
  policyChargeController.refreshPolicyChargeStatus,
);

export default router;