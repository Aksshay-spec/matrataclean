//server/modules/requestDocument/routes/requestDocumentWebhook.routes.ts
// Deliberately NOT behind `authenticate` — this is called by Cashfree's
// servers, not a logged-in user. Trust is established via HMAC signature
// verification inside the controller instead.
import { Router } from "express";
import { requestDocumentController } from "../controllers/requestDocument.controller";

const router = Router();

router.post("/", requestDocumentController.cashfreeWebhook);

export default router;