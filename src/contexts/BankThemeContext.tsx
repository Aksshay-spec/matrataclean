// src/contexts/BankThemeContext.tsx
//
// Dashboard theme colour per bank (ADMIN only). The admin picks a colour on
// the Profile page; it is stored per bank ("MATRATA" or a bank id) and applied
// to the sidebar and header whenever that bank is the applied one in the top
// bar. A bank with no colour keeps the default look.
//
// Mounted by AdminLayout, so it only exists while the admin dashboard is open.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useSelectedBank } from "@/contexts/SelectedBankContext";
import { bankThemeService, type BankThemes } from "@/services/bankThemeService";
import { buildThemeVars } from "@/lib/themeColor";
import "@/styles/bankTheme.css";

const CACHE_KEY = "matrata-bank-themes";

type BankThemeCtx = {
  /** Hex colour of the applied bank, or null for the default theme. */
  activeColor: string | null;
  /** Inline CSS variables for the header (undefined for the default theme). */
  headerStyle: CSSProperties | undefined;
  loading: boolean;
  /** Save a colour for a bank, or pass null to go back to the default. */
  saveColor: (bankKey: string, color: string | null) => Promise<void>;
};

const BankThemeContext = createContext<BankThemeCtx | undefined>(undefined);

function readCache(): BankThemes {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as BankThemes) : {};
  } catch {
    return {};
  }
}

function writeCache(themes: BankThemes) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(themes));
  } catch {
    /* storage unavailable — colours just won't be cached between reloads */
  }
}

export function BankThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { selectedBankId } = useSelectedBank();
  const isAdmin = user?.role === "ADMIN";

  // The cached copy makes the colour appear instantly on reload; the server
  // copy replaces it as soon as it arrives.
  const [themes, setThemes] = useState<BankThemes>(readCache);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    setLoading(true);
    bankThemeService
      .list()
      .then((data) => {
        if (cancelled) return;
        setThemes(data);
        writeCache(data);
      })
      .catch(() => {
        /* keep the cached colours */
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const activeColor = isAdmin ? (themes[selectedBankId] ?? null) : null;
  const vars = useMemo(
    () => (activeColor ? buildThemeVars(activeColor) : null),
    [activeColor],
  );

  // The sidebar (also the mobile drawer, which renders outside the layout)
  // reads --sidebar* from :root, so those are set on <html>.
  useLayoutEffect(() => {
    if (!vars) return;
    const root = document.documentElement;
    const names = Object.keys(vars.root);
    names.forEach((name) => root.style.setProperty(name, vars.root[name]));
    return () => {
      names.forEach((name) => root.style.removeProperty(name));
    };
  }, [vars]);

  const headerStyle = useMemo<CSSProperties | undefined>(
    () => (vars ? (vars.header as CSSProperties) : undefined),
    [vars],
  );

  const saveColor = useCallback(
    async (bankKey: string, color: string | null) => {
      await bankThemeService.save(bankKey, color);
      setThemes((prev) => {
        const next = { ...prev };
        if (color) next[bankKey] = color;
        else delete next[bankKey];
        writeCache(next);
        return next;
      });
    },
    [],
  );

  const value = useMemo<BankThemeCtx>(
    () => ({ activeColor, headerStyle, loading, saveColor }),
    [activeColor, headerStyle, loading, saveColor],
  );

  return (
    <BankThemeContext.Provider value={value}>
      {children}
    </BankThemeContext.Provider>
  );
}

export function useBankTheme(): BankThemeCtx {
  const ctx = useContext(BankThemeContext);
  if (!ctx) {
    throw new Error("useBankTheme must be used inside <BankThemeProvider>");
  }
  return ctx;
}