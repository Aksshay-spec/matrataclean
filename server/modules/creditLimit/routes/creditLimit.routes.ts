//server/modules/creditLimit/routes/creditLimit.routes.ts
import { Router } from "express";
import { creditLimitController } from "../controllers/creditLimit.controller";
import { authenticate } from "../../../middleware/authenticate";

// FIXED — this router never had `authenticate` wired in, so `req.user`
// was always undefined here and every call to GET /credit-limit/status
// fell straight into the controller's "Unauthorized" branch. The
// frontend (creditLimitService.getStatus, called from DonorRequests.tsx)
// silently treats any error as "fail open" (see loadCreditStatus's
// catch block), so the Donor Request / Request For Document buttons
// were NEVER actually disabled even after the center's credit limit was
// reached — the status check itself was failing on every request.
const router = Router();

router.use(authenticate);

router.get("/status", creditLimitController.getStatus);

export default router;