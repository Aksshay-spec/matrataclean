// server/modules/bank/controllers/bankTheme.controller.ts
//
// Dashboard theme colour per bank. `bankKey` is either "MATRATA" (the
// admin's own default view) or a bank id. A bank with no row simply uses the
// default theme.
import type { Request, Response } from "express";
import { prisma } from "../../../config/db";

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
const BANK_KEY = /^[A-Za-z0-9_-]{1,64}$/;

class BankThemeController {
  /** GET /api/banks/themes -> { success, data: { [bankKey]: "#rrggbb" } } */
  async getThemes(_req: Request, res: Response) {
    try {
      const rows = await prisma.bankTheme.findMany();
      const data: Record<string, string> = {};
      for (const row of rows) data[row.bankKey] = row.color;
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error("[getThemes] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  /**
   * PUT /api/banks/themes/:bankKey   body: { color: "#rrggbb" | null }
   * `null` resets the bank back to the default theme.
   */
  async saveTheme(req: Request, res: Response) {
    try {
      const bankKey = String(req.params.bankKey ?? "");
      if (!BANK_KEY.test(bankKey)) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid bank." });
      }

      const color = req.body?.color;

      if (color === null || color === undefined || color === "") {
        await prisma.bankTheme.deleteMany({ where: { bankKey } });
        return res
          .status(200)
          .json({ success: true, data: { bankKey, color: null } });
      }

      if (typeof color !== "string" || !HEX_COLOR.test(color)) {
        return res.status(400).json({
          success: false,
          message: "Color must be a hex value like #1e3a8a.",
        });
      }

      const normalized = color.toLowerCase();
      const row = await prisma.bankTheme.upsert({
        where: { bankKey },
        create: { bankKey, color: normalized },
        update: { color: normalized },
      });

      return res
        .status(200)
        .json({ success: true, data: { bankKey, color: row.color } });
    } catch (error: any) {
      console.error("[saveTheme] error:", error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

export const bankThemeController = new BankThemeController();