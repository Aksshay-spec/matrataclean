// server/modules/donorRequest/routes/donorRequest.routes.ts
import { Router } from "express";
import { donorRequestController } from "../controllers/donorRequest.controller";
import { authenticate } from "../../../middleware/authenticate";

const router = Router();

router.use(authenticate);

router.post("/", donorRequestController.createDonorRequest);
router.get("/", donorRequestController.getAllDonorRequests);
router.get("/sub-agents", donorRequestController.getSubAgents);
router.get(
  "/unassigned-subagent",
  donorRequestController.getUnassignedForSubAgent,
);
router.patch(
  "/bulk-assign-subagent",
  donorRequestController.bulkAssignSubAgent,
);
router.get("/:id/eligible-donors", donorRequestController.getEligibleDonors);
router.get("/:id", donorRequestController.getDonorRequestById);
router.put("/:id", donorRequestController.updateDonorRequest);
router.patch("/:id/status", donorRequestController.updateRequestStatus);

export default router;