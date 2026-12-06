/**
 * Centralized theme configuration for Matrata.
 *
 * Change brand colors / typography / radius here and the rest of the app
 * will pick them up. The CSS custom properties in `src/styles.css` are
 * derived from these values — keep both in sync when you update.
 */

export const theme = {
  brand: {
    name: "Matrata",
    tagline: "IVF Donor Bank Management",
    developer: {
      name: "UMID Infotech",
      url: "https://umidinfotech.in",
    },
  },
  colors: {
    primary: "#93DA97",
    primaryForeground: "#0A0A0A",
    secondary: "#000000",
    background: {
      light: "#FFFFFF",
      dark: "#0A0A0A",
    },
    foreground: {
      light: "#0A0A0A",
      dark: "#FAFAFA",
    },
  },
  radius: {
    sm: "0.375rem",
    md: "0.5rem",
    lg: "0.75rem",
    xl: "1rem",
  },
  typography: {
    fontFamily:
      'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
} as const;

export type AppTheme = typeof theme;
export default theme;
