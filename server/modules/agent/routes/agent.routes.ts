// server/modules/agent/routes/agent.routes.ts
import { Router } from "express";

import { agentController } from "../controllers/agent.controller";
import { authenticate } from "../../../middleware/authenticate";
// If you have role-gating middleware (e.g. requireRole(["ADMIN"])), wire it
// in on every route below — agent management should be ADMIN-only.
// import { requireRole } from "../../../middleware/requireRole";

const router = Router();

router.post("/", authenticate, agentController.createAgent);

// ADMIN — all agents in the system
router.get("/", authenticate, agentController.getAllAgents);

// Existence-only email/phone check, safe for any authenticated role.
router.get(
  "/check-contact",
  authenticate,
  agentController.checkContactExists,
);

router.get("/:id", authenticate, agentController.getAgentById);

router.put("/:id", authenticate, agentController.updateAgent);

export default router;