// src/services/bankThemeService.ts
import { api } from "@/lib/api";

/** { "MATRATA": "#1e3a8a", "<bankId>": "#0f766e", ... } */
export type BankThemes = Record<string, string>;

export const bankThemeService = {
  async list(): Promise<BankThemes> {
    const response = await api.get("/banks/themes");
    return (response.data?.data ?? {}) as BankThemes;
  },

  /** `color = null` resets the bank to the default theme. */
  async save(bankKey: string, color: string | null): Promise<void> {
    await api.put(`/banks/themes/${encodeURIComponent(bankKey)}`, { color });
  },
};