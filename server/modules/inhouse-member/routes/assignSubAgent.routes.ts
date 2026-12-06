// server/modules/inhouse-member/routes/assignSubAgent.routes.ts
import { Router } from "express";

import { assignSubAgentController } from "../controllers/assignSubAgent.controller";
import { authenticate, authorize } from "../../../middleware/authenticate";

const router = Router();

// Admin-only — placing an existing Sub-Agent under an Agent.
router.use(authenticate, authorize("ADMIN"));

router.get("/agents", assignSubAgentController.listAgents);
router.get("/sub-agents", assignSubAgentController.listSubAgents);
router.post("/", assignSubAgentController.assign);

export default router;