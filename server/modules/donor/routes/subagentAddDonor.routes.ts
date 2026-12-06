// server/modules/donor/routes/subagentAddDonor.routes.ts
import { Router } from "express";

import { subAgentAddDonorController } from "../controllers/subagentAddDonor.controller";
import { authenticate } from "../../../middleware/authenticate";

const router = Router();

// SUB_AGENT — add a donor against one of their assigned requests.
router.post("/", authenticate, subAgentAddDonorController.create);

// SUB_AGENT — donors they personally added. Must stay above admin "/".
router.get("/mine", authenticate, subAgentAddDonorController.getMine);

// CENTER — sub-agent-added donors for this center's requests.
router.get(
  "/center/mine",
  authenticate,
  subAgentAddDonorController.getForCenter,
);

// ADMIN — every sub-agent-added donor in the system.
router.get("/", authenticate, subAgentAddDonorController.getAll);

export default router;