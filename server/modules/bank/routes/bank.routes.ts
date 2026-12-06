// server/modules/bank/routes/bank.routes.ts
import { Router } from "express";

import { bankController } from "../controllers/bank.controller";
import { authenticate, authorize } from "../../../middleware/authenticate";
import { bankThemeController } from "../controllers/bankTheme.controller";
import { uploadMiddleware } from "../../../shared/logger/middleware/upload.middleware";

const router = Router();

// Sub-Admin / Bank management is ADMIN-only. Banks themselves have no
// login, so no other role ever reaches these routes.
router.use(authenticate, authorize("ADMIN"));

// Optional signature + stamp images are sent as multipart/form-data.
const bankFiles = uploadMiddleware.fields([
  { name: "signature", maxCount: 1 },
  { name: "stamp", maxCount: 1 },
]);

router.post("/", bankFiles, bankController.createBank);
router.get("/", bankController.getAllBanks);
router.get("/check-contact", bankController.checkContactExists);

// NOTE: these fixed paths MUST stay above "/:id" so they aren't
// swallowed by it.
router.get("/dashboard-stats", bankController.getDashboardStats);
router.get("/donor-assignments", bankController.listDonorAssignments);
router.put("/assign-donors", bankController.assignDonors);

// Dashboard theme colour per bank ("MATRATA" or a bank id).
router.get("/themes", bankThemeController.getThemes);
router.put("/themes/:bankKey", bankThemeController.saveTheme);

router.get("/:id", bankController.getBankById);
router.put("/:id", bankFiles, bankController.updateBank);
router.delete("/:id", bankController.deleteBank);

export default router;