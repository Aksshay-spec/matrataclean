// server/modules/bank/services/bankTheme.service.ts
//
// Dashboard theme colour per bank. `bankKey` is either "MATRATA" (the admin's
// own default view) or a bank id. A bank with no row uses the default theme.
import { prisma } from "../../../config/db";

class BankThemeService {
  /** { [bankKey]: "#rrggbb" } for every bank that has a custom colour. */
  async getThemes(): Promise<Record<string, string>> {
    const rows = await prisma.bankTheme.findMany();
    return Object.fromEntries(rows.map((row) => [row.bankKey, row.color]));
  }

  /** Saves the colour, or removes it (back to default) when `color` is null. */
  async saveTheme(
    bankKey: string,
    color: string | null,
  ): Promise<{ bankKey: string; color: string | null }> {
    if (color === null) {
      await prisma.bankTheme.deleteMany({ where: { bankKey } });
      return { bankKey, color: null };
    }

    const row = await prisma.bankTheme.upsert({
      where: { bankKey },
      create: { bankKey, color },
      update: { color },
    });
    return { bankKey, color: row.color };
  }
}

export const bankThemeService = new BankThemeService();