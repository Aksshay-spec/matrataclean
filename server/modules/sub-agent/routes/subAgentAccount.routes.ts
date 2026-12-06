// server/modules/sub-agent/routes/subAgentAccount.routes.ts
import { Router } from "express";

import { subAgentAccountController } from "../controllers/subAgentAccount.controller";
import { authenticate } from "../../../middleware/authenticate";

const router = Router();

router.get(
  "/commission-rate",
  authenticate,
  subAgentAccountController.getMyCommissionRate,
);

// List all accounts
router.get(
  "/bank-details",
  authenticate,
  subAgentAccountController.listMyBankDetails,
);

// Add a new account (no edit endpoint — accounts are immutable once created)
router.post(
  "/bank-details",
  authenticate,
  subAgentAccountController.addMyBankDetails,
);

// Select one account as the withdrawal/payout account
router.patch(
  "/bank-details/:id/select",
  authenticate,
  subAgentAccountController.selectMyBankDetails,
);

export default router;