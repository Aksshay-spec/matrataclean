// server/modules/inhouse-member/routes/inhouseMember.routes.ts
import { Router } from "express";

import { inhouseMemberController } from "../controllers/inhouseMember.controller";
import { authenticate, authorize } from "../../../middleware/authenticate";

const router = Router();

// In-house member management (Agent + Sub-Agent creation/listing/editing)
// is ADMIN-only.
router.use(authenticate, authorize("ADMIN"));

router.post("/", inhouseMemberController.createMember);
router.get("/", inhouseMemberController.getAllMembers);
router.get("/check-contact", inhouseMemberController.checkContactExists);
router.get("/:id", inhouseMemberController.getMemberById);
router.put("/:id", inhouseMemberController.updateMember);

export default router;