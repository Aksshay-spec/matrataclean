// src/components/profile/ThemeColorCard.tsx
//
// ADMIN only — pick the dashboard (sidebar + header) colour for the bank
// that is currently applied in the top bar. Text colours are chosen
// automatically so everything stays readable on the picked colour.
import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Palette, RotateCcw, Save } from "lucide-react";
import { toast } from "sonner";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { useSelectedBank } from "@/contexts/SelectedBankContext";
import { useBankTheme } from "@/contexts/BankThemeContext";
import {
  THEME_PRESETS,
  buildThemeVars,
  normalizeHex,
} from "@/lib/themeColor";

// Shown in the picker before any colour has been chosen (the app's brand green).
const PICKER_FALLBACK = "#93da97";

export function ThemeColorCard() {
  const { selectedBankId, selectedBankName } = useSelectedBank();
  const { activeColor, saveColor } = useBankTheme();

  // null = default theme
  const [picked, setPicked] = useState<string | null>(activeColor);
  const [hexInput, setHexInput] = useState(activeColor ?? "");
  const [saving, setSaving] = useState(false);

  // Follow the applied bank: switching bank loads that bank's colour.
  useEffect(() => {
    setPicked(activeColor);
    setHexInput(activeColor ?? "");
  }, [activeColor, selectedBankId]);

  const choose = (hex: string | null) => {
    setPicked(hex);
    setHexInput(hex ?? "");
  };

  const onHexChange = (value: string) => {
    setHexInput(value);
    const normalized = normalizeHex(value);
    if (normalized) setPicked(normalized);
  };

  const dirty = picked !== activeColor;
  const hexInvalid = hexInput.trim() !== "" && !normalizeHex(hexInput);

  const preview = useMemo(
    () => (picked ? buildThemeVars(picked).preview : null),
    [picked],
  );

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveColor(selectedBankId, picked);
      toast.success(
        picked
          ? `Theme color saved for ${selectedBankName}`
          : `${selectedBankName} is back to the default theme`,
      );
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to save theme color",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Palette className="h-4 w-4" />
          Theme Color — {selectedBankName}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          The color you save here is used for the header and sidebar whenever{" "}
          <span className="font-medium text-foreground">
            {selectedBankName}
          </span>{" "}
          is the selected bank. Each bank can have its own color, and text
          colors adjust automatically so they stay readable.
        </p>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="grid gap-6 md:grid-cols-2">
          {/* ── Picker ── */}
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="theme-color-picker">Pick a color</Label>
              <div className="flex items-center gap-3">
                <input
                  id="theme-color-picker"
                  type="color"
                  value={picked ?? PICKER_FALLBACK}
                  onChange={(e) => choose(e.target.value.toLowerCase())}
                  className="h-10 w-14 cursor-pointer rounded-md border border-border bg-transparent p-1"
                  aria-label="Theme color picker"
                />
                <Input
                  value={hexInput}
                  onChange={(e) => onHexChange(e.target.value)}
                  placeholder="#1e3a8a"
                  maxLength={7}
                  className="max-w-[140px] font-mono"
                />
              </div>
              {hexInvalid && (
                <p className="text-xs text-destructive">
                  Enter a valid hex color, e.g. #1e3a8a
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label>Quick colors</Label>
              <div className="flex flex-wrap gap-2">
                {THEME_PRESETS.map((preset) => {
                  const selected = picked === preset.hex;
                  const fg = buildThemeVars(preset.hex).preview.fg;
                  return (
                    <button
                      key={preset.hex}
                      type="button"
                      title={preset.name}
                      aria-label={preset.name}
                      onClick={() => choose(preset.hex)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-border shadow-sm transition-transform hover:scale-110"
                      style={{ backgroundColor: preset.hex, color: fg }}
                    >
                      {selected && <Check className="h-4 w-4" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* ── Live preview ── */}
          <div className="space-y-1.5">
            <Label>Preview</Label>
            <div className="overflow-hidden rounded-lg border border-border">
              <div className="flex h-44">
                <div
                  className="flex w-1/3 flex-col gap-2 border-r p-3 text-xs"
                  style={{
                    backgroundColor: preview?.bg ?? "#ffffff",
                    color: preview?.fg ?? "#1a1a1a",
                    borderColor: preview?.border ?? "#ececec",
                  }}
                >
                  <div className="font-bold">Matrata</div>
                  <div
                    className="rounded px-2 py-1 font-medium"
                    style={{
                      backgroundColor: preview?.accent ?? "#f3faf3",
                    }}
                  >
                    Dashboard
                  </div>
                  <div className="px-2 py-1">Donors</div>
                  <div className="px-2 py-1">Centers</div>
                </div>
                <div className="flex flex-1 flex-col">
                  <div
                    className="flex h-10 items-center justify-between border-b px-3 text-xs"
                    style={{
                      backgroundColor: preview?.bg ?? "#ffffff",
                      color: preview?.fg ?? "#0a0a0a",
                      borderColor: preview?.border ?? "#e5e7eb",
                    }}
                  >
                    <span style={{ color: preview?.muted }}>
                      Welcome back, Admin
                    </span>
                    <span className="font-medium">{selectedBankName}</span>
                  </div>
                  <div className="flex-1 bg-muted/30 p-3 text-xs text-muted-foreground">
                    Page content stays the same.
                  </div>
                </div>
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              {picked
                ? `Selected: ${picked}`
                : "Default theme (no custom color)."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            onClick={handleSave}
            disabled={!dirty || saving || hexInvalid}
            className="gap-2 bg-primary text-black hover:text-white"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save theme
          </Button>
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            disabled={saving || (picked === null && activeColor === null)}
            onClick={() => choose(null)}
          >
            <RotateCcw className="h-4 w-4" />
            Use default
          </Button>
          {picked === null && activeColor !== null && (
            <span className="text-xs text-muted-foreground">
              Click “Save theme” to go back to the default colors.
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}