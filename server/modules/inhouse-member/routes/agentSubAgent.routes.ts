// server/modules/inhouse-member/routes/agentSubAgent.routes.ts
import { Router } from "express";
import { authenticate, authorize } from "../../../middleware/authenticate";
import { agentSubAgentController } from "../controllers/agentSubAgent.controller";

const router = Router();

// AGENT-only: an Agent managing their own Sub-Agents.
router.use(authenticate, authorize("AGENT"));

// "/check-contact" must stay above "/:id", otherwise "/:id" would swallow it.
router.get("/check-contact", agentSubAgentController.checkContactExists);

router.post("/", agentSubAgentController.createSubAgent);
router.get("/", agentSubAgentController.getMySubAgents);
router.get("/:id", agentSubAgentController.getSubAgentById);
router.put("/:id", agentSubAgentController.updateSubAgent);

export default router;