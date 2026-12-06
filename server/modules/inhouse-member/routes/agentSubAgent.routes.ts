// server/modules/inhouse-member/routes/agentSubAgent.routes.ts
import { Router } from "express";

import { agentSubAgentController } from "../controllers/agentSubAgent.controller";
import { authenticate, authorize } from "../../../middleware/authenticate";

const router = Router();

// Agent-only: an Agent managing Sub-Agents they created.
router.use(authenticate, authorize("AGENT"));

router.post("/", agentSubAgentController.createSubAgent);
router.get("/", agentSubAgentController.getMySubAgents);
router.get("/check-contact", agentSubAgentController.checkContactExists);
router.get("/:id", agentSubAgentController.getSubAgentById);
router.put("/:id", agentSubAgentController.updateSubAgent);

export default router;