// server/modules/bank/controllers/bankTheme.controller.ts
//
// Dashboard theme colour per bank. `bankKey` is either "MATRATA" (the
// admin's own default view) or a bank id.
// (Errors are handled by the global `errorHandler` — see bank.controller.ts.)
import type { Request, Response } from "express";
import { bankThemeService } from "../services/bankTheme.service";
import { bankKeySchema, saveThemeSchema } from "../validators/bank.validator";

class BankThemeController {
  /** GET /api/banks/themes -> { success, data: { [bankKey]: "#rrggbb" } } */
  async getThemes(_req: Request, res: Response) {
    const data = await bankThemeService.getThemes();

    return res.status(200).json({ success: true, data });
  }

  /**
   * PUT /api/banks/themes/:bankKey   body: { color: "#rrggbb" | null }
   * `null` resets the bank back to the default theme.
   */
  async saveTheme(req: Request, res: Response) {
    const bankKey = bankKeySchema.parse(req.params.bankKey);
    const { color } = saveThemeSchema.parse(req.body ?? {});

    const data = await bankThemeService.saveTheme(bankKey, color);

    return res.status(200).json({ success: true, data });
  }
}

export const bankThemeController = new BankThemeController();