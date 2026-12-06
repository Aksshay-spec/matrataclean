// server/modules/donor/routes/agentSubAgentDonor.routes.ts
import { Router } from "express";

import { agentSubAgentDonorController } from "../controllers/agentSubAgentDonor.controller";
import { authenticate } from "../../../middleware/authenticate";

const router = Router();

// AGENT — full list of sub-agent-added donors.
router.get("/", authenticate, agentSubAgentDonorController.getForAgent);

// AGENT — advance a donor's call status. One-way: CALL_DONE -> FOLLOW_UP.
router.patch(
  "/:id/call-status",
  authenticate,
  agentSubAgentDonorController.updateCallStatus,
);

export default router;