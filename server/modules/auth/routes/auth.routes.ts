// server/modules/auth/routes/auth.routes.ts
import { Router } from "express";
import { authController } from "../controllers/auth.controller";
import { authenticate, authorize } from "../../../middleware/authenticate";

const router = Router();

// Public
router.post("/login", authController.login);
router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);
router.post("/forgot-password", authController.forgotPassword);
router.post("/reset-password", authController.resetPassword);

// Admin only — this endpoint can create users with ANY role (including ADMIN),
// so it must never be open to the public.
router.post(
  "/register",
  authenticate,
  authorize("ADMIN"),
  authController.register,
);

// Any logged-in user
router.get("/me", authenticate, authController.getMe);

export default router;