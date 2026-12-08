// src/hooks/useBankList.ts
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { bankService } from "@/services/bankService";
import { getApiErrorMessage } from "@/lib/apiError";
import type { Bank } from "@/types/bank";

/**
 * The Banks list plus the two actions the list page performs on it.
 * Errors are shown as toasts; the local list is updated on success so no
 * reload is needed.
 */
export function useBankList() {
  const [banks, setBanks] = useState<Bank[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    bankService
      .list()
      .then((list) => {
        if (!cancelled) setBanks(list);
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(getApiErrorMessage(error, "Failed to load banks"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  /** Activate / deactivate a bank. */
  const changeStatus = useCallback(async (bankId: string, isActive: boolean) => {
    setUpdatingId(bankId);
    try {
      const updated = await bankService.updateStatus(bankId, isActive);
      setBanks((prev) =>
        prev.map((bank) =>
          bank.id === bankId ? { ...bank, isActive: updated.isActive } : bank,
        ),
      );
      toast.success(`Bank status updated to ${isActive ? "ACTIVE" : "INACTIVE"}.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to update status"));
    } finally {
      setUpdatingId(null);
    }
  }, []);

  /** Delete a bank. Resolves to true when it was deleted. */
  const removeBank = useCallback(async (bank: Bank): Promise<boolean> => {
    try {
      await bankService.remove(bank.id);
      setBanks((prev) => prev.filter((item) => item.id !== bank.id));
      toast.success("Bank deleted successfully.");
      return true;
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to delete bank"));
      return false;
    }
  }, []);

  return { banks, loading, updatingId, changeStatus, removeBank };
}