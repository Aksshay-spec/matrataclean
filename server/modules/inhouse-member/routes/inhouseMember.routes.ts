// server/modules/inhouse-member/routes/inhouseMember.routes.ts
import { Router } from "express";
import { authenticate, authorize } from "../../../middleware/authenticate";
import { inhouseMemberController } from "../controllers/inhouseMember.controller";

const router = Router();

// Managing Agents and Sub-Agents (create / list / edit) is ADMIN-only.
router.use(authenticate, authorize("ADMIN"));

// "/check-contact" must stay above "/:id", otherwise "/:id" would swallow it.
router.get("/check-contact", inhouseMemberController.checkContactExists);

router.post("/", inhouseMemberController.createMember);
router.get("/", inhouseMemberController.getAllMembers);
router.get("/:id", inhouseMemberController.getMemberById);
router.put("/:id", inhouseMemberController.updateMember);

export default router;