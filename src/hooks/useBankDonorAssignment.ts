// src/hooks/useBankDonorAssignment.ts
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { bankService } from "@/services/bankService";
import { getApiErrorMessage } from "@/lib/apiError";
import type { Bank, DonorAssignment } from "@/types/bank";

/**
 * Data + actions for the "which donors belong to this bank" screen.
 * Loads the bank, all banks (to show names) and every donor's assignment.
 */
export function useBankDonorAssignment(bankId: string | undefined) {
  const navigate = useNavigate();

  const [bank, setBank] = useState<Bank | null>(null);
  const [banks, setBanks] = useState<Bank[]>([]);
  const [donors, setDonors] = useState<DonorAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const bankName = bank?.name;

  useEffect(() => {
    if (!bankId) return;
    let cancelled = false;

    (async () => {
      try {
        const [thisBank, allBanks, assignments] = await Promise.all([
          bankService.getById(bankId),
          bankService.list(),
          bankService.listDonorAssignments(),
        ]);
        if (cancelled) return;

        if (!thisBank) {
          toast.error("Bank not found");
          navigate("/banks");
          return;
        }
        setBank(thisBank);
        setBanks(allBanks);
        setDonors(assignments);
      } catch (error) {
        if (cancelled) return;
        toast.error(getApiErrorMessage(error, "Failed to load data"));
        navigate("/banks");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [bankId, navigate]);

  /**
   * Moves the given donors to `targetBankId` (null = back to Matrata).
   * Resolves to true when it worked.
   */
  const assign = useCallback(
    async (targetBankId: string | null, donorIds: string[]): Promise<boolean> => {
      if (donorIds.length === 0) return false;

      setSaving(true);
      try {
        const { updated } = await bankService.assignDonors(
          targetBankId,
          donorIds,
        );
        const moved = new Set(donorIds);
        setDonors((prev) =>
          prev.map((donor) =>
            moved.has(donor.id) ? { ...donor, bankId: targetBankId } : donor,
          ),
        );
        toast.success(
          targetBankId
            ? `${updated} donor(s) assigned to ${bankName}`
            : `${updated} donor(s) moved back to Matrata`,
        );
        return true;
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Failed to update donors"));
        return false;
      } finally {
        setSaving(false);
      }
    },
    [bankName],
  );

  return { bank, banks, donors, loading, saving, assign };
}