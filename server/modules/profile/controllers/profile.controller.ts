// server/modules/profile/controllers/profile.controller.ts
import type { Request, Response } from "express";

import { updateProfileSchema } from "../validators/profile.validator";
import { profileService } from "../services/profile.service";

class ProfileController {
  /**
   * GET /api/profile/me
   * Works for every authenticated role (ADMIN / AGENT / SUB_AGENT / CENTER).
   */
  async getMyProfile(req: Request, res: Response) {
    try {
      const userId = req.user!.userId;
      const profile = await profileService.getMyProfile(userId);

      if (!profile) {
        return res.status(404).json({
          success: false,
          message: "User not found.",
        });
      }

      return res.status(200).json({ success: true, data: profile });
    } catch (error: any) {
      console.error("[getMyProfile] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * PATCH /api/profile/me
   * Editable fields: phoneNumber, password, address, state, city.
   */
  async updateMyProfile(req: Request, res: Response) {
    try {
      const userId = req.user!.userId;
      const payload = updateProfileSchema.parse(req.body);

      const profile = await profileService.updateMyProfile(
        userId,
        payload,
        req.requestId,
      );

      return res.status(200).json({
        success: true,
        message: "Profile updated successfully.",
        data: profile,
      });
    } catch (error: any) {
      if (error.code === "P2002") {
        return res.status(409).json({
          success: false,
          message: "This phone number is already in use by another account.",
        });
      }
      if (error.name === "ZodError") {
        return res.status(400).json({
          success: false,
          message: "Invalid input.",
          errors: error.errors,
        });
      }
      console.error("[updateMyProfile] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const profileController = new ProfileController();