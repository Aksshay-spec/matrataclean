// server/modules/inhouse-member/routes/assignSubAgent.routes.ts
import { Router } from "express";
import { authenticate, authorize } from "../../../middleware/authenticate";
import { assignSubAgentController } from "../controllers/assignSubAgent.controller";

const router = Router();

// ADMIN-only: placing an existing Sub-Agent under an Agent.
//
// In app.ts this router must be mounted BEFORE the "/api/inhouse-members"
// one, otherwise that router's "/:id" would treat "assign-sub-agents" as a
// member id.
router.use(authenticate, authorize("ADMIN"));

router.get("/agents", assignSubAgentController.listAgents);
router.get("/sub-agents", assignSubAgentController.listSubAgents);
router.post("/", assignSubAgentController.assign);

export default router;