// src/contexts/SelectedBankContext.tsx
//
// Holds the bank the ADMIN has *applied* in the top bar. "MATRATA" (the
// admin's own account) is the default. Pages such as /dashboard read
// `selectedBankId` to decide whose data to show.
//
// Only the *applied* value lives here — the dropdown's un-applied choice
// is local state in TopBar, so nothing reloads until Apply is clicked.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/contexts/AuthContext";
import { bankService, MATRATA_ID, type Bank } from "@/services/bankService";

const STORAGE_KEY = "matrata-selected-bank";

type SelectedBankCtx = {
  banks: Bank[];
  loadingBanks: boolean;
  // "MATRATA" or a bank id
  selectedBankId: string;
  // Display name of the applied bank ("Matrata" for the default)
  selectedBankName: string;
  isMatrata: boolean;
  applyBank: (bankId: string) => void;
  refreshBanks: () => Promise<void>;
};

const SelectedBankContext = createContext<SelectedBankCtx | undefined>(
  undefined,
);

function readStored(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || MATRATA_ID;
  } catch {
    return MATRATA_ID;
  }
}

function writeStored(value: string) {
  try {
    if (value === MATRATA_ID) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, value);
  } catch {
    /* storage unavailable — selection just won't persist across reloads */
  }
}

export function SelectedBankProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";

  const [banks, setBanks] = useState<Bank[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(false);
  const [selectedBankId, setSelectedBankId] = useState<string>(readStored);

  const refreshBanks = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingBanks(true);
    try {
      setBanks(await bankService.list());
    } catch {
      // Keep whatever list we already had; the dropdown still works with Matrata.
    } finally {
      setLoadingBanks(false);
    }
  }, [isAdmin]);

  // Load banks once an admin is signed in; reset everything on logout / role change.
  useEffect(() => {
    if (isAdmin) {
      refreshBanks();
    } else {
      setBanks([]);
      setSelectedBankId(MATRATA_ID);
      writeStored(MATRATA_ID);
    }
  }, [isAdmin, refreshBanks]);

  // If the applied bank no longer exists (deleted), fall back to Matrata.
  useEffect(() => {
    if (
      isAdmin &&
      !loadingBanks &&
      selectedBankId !== MATRATA_ID &&
      banks.length > 0 &&
      !banks.some((b) => b.id === selectedBankId)
    ) {
      setSelectedBankId(MATRATA_ID);
      writeStored(MATRATA_ID);
    }
  }, [isAdmin, loadingBanks, banks, selectedBankId]);

  const applyBank = useCallback((bankId: string) => {
    setSelectedBankId(bankId);
    writeStored(bankId);
  }, []);

  const value = useMemo<SelectedBankCtx>(() => {
    const selected = banks.find((b) => b.id === selectedBankId);
    return {
      banks,
      loadingBanks,
      selectedBankId,
      selectedBankName:
        selectedBankId === MATRATA_ID ? "Matrata" : (selected?.name ?? "Bank"),
      isMatrata: selectedBankId === MATRATA_ID,
      applyBank,
      refreshBanks,
    };
  }, [banks, loadingBanks, selectedBankId, applyBank, refreshBanks]);

  return (
    <SelectedBankContext.Provider value={value}>
      {children}
    </SelectedBankContext.Provider>
  );
}

export function useSelectedBank(): SelectedBankCtx {
  const ctx = useContext(SelectedBankContext);
  if (!ctx) {
    throw new Error(
      "useSelectedBank must be used inside <SelectedBankProvider>",
    );
  }
  return ctx;
}