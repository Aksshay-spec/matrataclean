// src/lib/themeColor.ts
//
// Turns one colour picked by the admin into the CSS variables used by the
// admin sidebar and header, choosing text colours that stay readable on it.

export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

type RGB = [number, number, number];

const LIGHT_TEXT: RGB = [255, 255, 255];
const DARK_TEXT: RGB = [17, 24, 39];

export function normalizeHex(value: string): string | null {
  const v = value.trim();
  const withHash = v.startsWith("#") ? v : `#${v}`;
  if (/^#[0-9a-fA-F]{3}$/.test(withHash)) {
    const [, r, g, b] = withHash;
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  return HEX_COLOR_REGEX.test(withHash) ? withHash.toLowerCase() : null;
}

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function luminance([r, g, b]: RGB): number {
  const f = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(a: RGB, b: RGB): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** White or near-black — whichever is easier to read on `bg`. */
export function readableTextOn(bg: RGB): RGB {
  return contrast(bg, LIGHT_TEXT) >= contrast(bg, DARK_TEXT)
    ? LIGHT_TEXT
    : DARK_TEXT;
}

function mix(a: RGB, b: RGB, t: number): RGB {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

const triple = ([r, g, b]: RGB) => `${r} ${g} ${b}`;
const rgba = ([r, g, b]: RGB, a: number) => `rgba(${r}, ${g}, ${b}, ${a})`;

export type ThemeVars = {
  /** Variables set on <html> — the sidebar already reads these. */
  root: Record<string, string>;
  /** Variables set on the top header (used by styles/bankTheme.css). */
  header: Record<string, string>;
  /** Plain colours, for the live preview on the profile page. */
  preview: {
    bg: string;
    fg: string;
    muted: string;
    accent: string;
    border: string;
  };
};

export function buildThemeVars(hex: string): ThemeVars {
  const bg = hexToRgb(hex);
  const fg = readableTextOn(bg);
  const accent = mix(bg, fg, 0.16); // hover / active row
  const accentFg = readableTextOn(accent);
  const border = mix(bg, fg, 0.22);

  return {
    root: {
      "--sidebar": triple(bg),
      "--sidebar-foreground": triple(fg),
      "--sidebar-accent": triple(accent),
      "--sidebar-accent-foreground": triple(accentFg),
      "--sidebar-border": triple(border),
      "--sidebar-ring": triple(fg),
    },
    header: {
      "--th-bg": hex,
      "--th-fg": `rgb(${triple(fg)})`,
      "--th-muted": rgba(fg, 0.78),
      "--th-border": rgba(fg, 0.25),
      "--th-hover": rgba(fg, 0.16),
      "--th-field": rgba(fg, 0.1),
    },
    preview: {
      bg: hex,
      fg: `rgb(${triple(fg)})`,
      muted: rgba(fg, 0.78),
      accent: `rgb(${triple(accent)})`,
      border: `rgb(${triple(border)})`,
    },
  };
}

export const THEME_PRESETS: { name: string; hex: string }[] = [
  { name: "Navy", hex: "#1e3a8a" },
  { name: "Indigo", hex: "#4338ca" },
  { name: "Purple", hex: "#7e22ce" },
  { name: "Teal", hex: "#0f766e" },
  { name: "Forest", hex: "#166534" },
  { name: "Crimson", hex: "#b91c1c" },
  { name: "Orange", hex: "#c2410c" },
  { name: "Slate", hex: "#334155" },
  { name: "Charcoal", hex: "#18181b" },
  { name: "Sky", hex: "#bae6fd" },
  { name: "Mint", hex: "#bbf7d0" },
  { name: "Sand", hex: "#fde68a" },
];