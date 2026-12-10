// server/modules/center/routes/center.routes.ts
import { Router } from "express";
import { authenticate, authorize } from "../../../middleware/authenticate";
import { centerController } from "../controllers/center.controller";

const router = Router();

// Every route needs a logged-in user.
router.use(authenticate);

// The center list feeds the donor forms of Admins, Agents and Centers
// (Agents / Centers get a trimmed list — see the controller).
router.get(
  "/",
  authorize("ADMIN", "AGENT", "CENTER"),
  centerController.getAllCenters,
);

// Everything else changes or exposes center data, pricing rules or login
// accounts, so it is ADMIN-only.
router.post("/", authorize("ADMIN"), centerController.createCenter);
router.get("/:id", authorize("ADMIN"), centerController.getCenterById);
router.put("/:id", authorize("ADMIN"), centerController.updateCenter);
router.patch("/:id/approve", authorize("ADMIN"), centerController.approveCenter);
router.patch("/:id/reject", authorize("ADMIN"), centerController.rejectCenter);
router.delete("/:id", authorize("ADMIN"), centerController.deleteCenter);

export default router;