//server/modules/center/routes/center.routes.ts
import { Router } from "express";
import { centerController } from "../controllers/center.controller";

const router = Router();

router.post("/", centerController.createCenter);
router.get("/", centerController.getAllCenters);
router.get("/:id", centerController.getCenterById);
router.put("/:id", centerController.updateCenter);
router.patch("/:id/approve", centerController.approveCenter);
router.patch("/:id/reject", centerController.rejectCenter);
router.delete("/:id", centerController.deleteCenter);

export default router;