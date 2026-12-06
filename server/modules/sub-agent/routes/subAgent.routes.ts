// server/modules/sub-agent/routes/subAgent.routes.ts
import { Router } from "express";

import { subAgentController } from "../controllers/subAgent.controller";
import { authenticate } from "../../../middleware/authenticate";
// If you have role-gating middleware (e.g. requireRole(["ADMIN"])), wire it
// in on every route below — sub-agent management should be ADMIN-only.
// import { requireRole } from "../../../middleware/requireRole";

const router = Router();

router.post("/", authenticate, subAgentController.createSubAgent);

// ADMIN — all sub-agents in the system
router.get("/", authenticate, subAgentController.getAllSubAgents);

// Existence-only email/phone check, safe for any authenticated role.
router.get(
  "/check-contact",
  authenticate,
  subAgentController.checkContactExists,
);

router.get("/:id", authenticate, subAgentController.getSubAgentById);

router.put("/:id", authenticate, subAgentController.updateSubAgent);

export default router;