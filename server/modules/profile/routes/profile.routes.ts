//server/modules/profile/routes/profile.routes.ts
import { Router } from "express";
import { profileController } from "../controllers/profile.controller";
import { authenticate } from "../../../middleware/authenticate";

const router = Router();

// Shared across ADMIN / AGENT / SUB_AGENT / CENTER — every role reads and
// updates "its own" profile via the same two endpoints, keyed off the JWT.
router.get("/me", authenticate, profileController.getMyProfile);
router.patch("/me", authenticate, profileController.updateMyProfile);

export default router;