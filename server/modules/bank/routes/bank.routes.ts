// server/modules/bank/routes/bank.routes.ts
import { Router } from "express";
import { authenticate, authorize } from "../../../middleware/authenticate";
import { uploadMiddleware } from "../../../shared/logger/middleware/upload.middleware";
import { bankController } from "../controllers/bank.controller";
import { bankDonorController } from "../controllers/bankDonor.controller";
import { bankThemeController } from "../controllers/bankTheme.controller";

const router = Router();

// Sub-Admin / Bank management is ADMIN-only. Banks themselves have no
// login, so no other role ever reaches these routes.
router.use(authenticate, authorize("ADMIN"));

// Optional signature + stamp images are sent as multipart/form-data.
const bankFiles = uploadMiddleware.fields([
  { name: "signature", maxCount: 1 },
  { name: "stamp", maxCount: 1 },
]);

// ── Fixed paths ─────────────────────────────────────────────────────────────
// These MUST stay above "/:id", otherwise "/:id" would swallow them.
router.get("/check-contact", bankController.checkContactExists);

// Donors <-> banks
router.get("/dashboard-stats", bankDonorController.getDashboardStats);
router.get("/donor-assignments", bankDonorController.listDonorAssignments);
router.put("/assign-donors", bankDonorController.assignDonors);

// Dashboard theme colour per bank ("MATRATA" or a bank id)
router.get("/themes", bankThemeController.getThemes);
router.put("/themes/:bankKey", bankThemeController.saveTheme);

// ── Bank CRUD ───────────────────────────────────────────────────────────────
router.post("/", bankFiles, bankController.createBank);
router.get("/", bankController.getAllBanks);
router.get("/:id", bankController.getBankById);
router.put("/:id", bankFiles, bankController.updateBank);
router.delete("/:id", bankController.deleteBank);

export default router;