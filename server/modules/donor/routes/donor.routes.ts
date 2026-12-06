// server/modules/donor/routes/donor.routes.ts
import { Router } from "express";

import { donorController } from "../controllers/donor.controller";
import { uploadMiddleware } from "../../../shared/logger/middleware/upload.middleware";
import { authenticate } from "../../../middleware/authenticate";

const router = Router();

router.post("/", authenticate, donorController.createDonor);

// ADMIN — all donors in the system
router.get("/", authenticate, donorController.getAllDonors);

// CENTER — every donor under the logged-in center (added by anyone there).
router.get("/center/mine", authenticate, donorController.getMyDonors);

// role-agnostic "donors I personally created" (SUB_AGENT / AGENT self-view)
router.get("/created-by-me", authenticate, donorController.getMyCreatedDonors);

// NEW — AGENT: sub-agent-added donors not yet claimed, filterable by
// the sub-agent's own state/city. Must stay above "/:id".
router.get(
  "/agent/sub-agent-donors",
  authenticate,
  donorController.getSubAgentDonorsForAgent,
);

// NEW — AGENT: donors created directly by this agent OR claimed from
// the sub-agent pool. Must stay above "/:id".
router.get(
  "/agent/my-donors",
  authenticate,
  donorController.getMyAgentDonors,
);

// existence-only Aadhaar check, safe for any authenticated role.
router.get(
  "/check-aadhaar/:aadhaar",
  authenticate,
  donorController.checkAadhaarExists,
);

// Aadhaar card image -> extracted details + "does this donor already exist".
// Must stay above "/:id".
router.post(
  "/aadhaar-extract",
  authenticate,
  uploadMiddleware.array("aadhaar", 2),
  donorController.extractAadhaar,
);

router.get("/:id", authenticate, donorController.getDonorById);

router.put("/:id", authenticate, donorController.updateDonor);

// NEW — AGENT: claim + complete a sub-agent-originated donor.
router.patch("/:id/claim", authenticate, donorController.claimDonor);

// ADMIN ONLY. Wire in role-gating middleware here once available
// (e.g. requireRole(["ADMIN"])).
router.patch(
  "/:id/status",
  authenticate,
  donorController.updateDonorStatus,
);

router.post(
  "/:id/photo",
  authenticate,
  uploadMiddleware.single("photo"),
  donorController.uploadDonorPhoto,
);

router.post(
  "/:id/health-reports",
  authenticate,
  uploadMiddleware.fields([
    { name: "document1", maxCount: 1 },
    { name: "document2", maxCount: 1 },
    { name: "document3", maxCount: 1 },
    { name: "document4", maxCount: 1 },
    { name: "document5", maxCount: 1 },
    { name: "document6", maxCount: 1 },
    { name: "document7", maxCount: 1 },
    { name: "document8", maxCount: 1 },
    { name: "document9", maxCount: 1 },
    { name: "document10", maxCount: 1 },
  ]),
  donorController.uploadHealthReports,
);

export default router;