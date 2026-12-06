//server/modules/requestDocument/routes/requestDocumentReturn.routes.ts
//
// Deliberately NOT behind `authenticate` (unlike requestDocument.routes.ts).
// Cashfree redirects the user's browser here with a plain top-level GET —
// no Authorization header is or can be attached to that navigation, so this
// route must be public. Payment status is still verified server-side
// against Cashfree's API (source of truth) inside the controller, so this
// being public does not let anyone fake a payment — it only lets anyone
// *ask us to re-check* a given request's real status, same trust model as
// the existing Cashfree webhook route.
import { Router } from "express";
import { requestDocumentController } from "../controllers/requestDocument.controller";

const router = Router();

router.get(
  "/:id/platform-charge/return",
  requestDocumentController.platformChargeReturn,
);

export default router;