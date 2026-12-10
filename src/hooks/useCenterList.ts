// src/hooks/useCenterList.ts
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/apiError";
import { centerService } from "@/services/centerService";
import type { Center, CenterStatus } from "@/types/center";

/**
 * The Centers list plus the status change the list page performs on it.
 * Errors are shown as toasts; the local list is updated on success so no
 * reload is needed.
 */
export function useCenterList() {
  const [centers, setCenters] = useState<Center[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    centerService
      .list()
      .then((list) => {
        if (!cancelled) setCenters(list);
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(getApiErrorMessage(error, "Failed to load centers"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const changeStatus = useCallback(
    async (centerId: string, status: CenterStatus) => {
      setUpdatingId(centerId);
      try {
        const updated = await centerService.updateStatus(centerId, status);
        setCenters((prev) =>
          prev.map((center) =>
            center.id === centerId
              ? { ...center, status: updated.status ?? status }
              : center,
          ),
        );
        toast.success(`Center status updated to ${status}.`);
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Failed to update status"));
      } finally {
        setUpdatingId(null);
      }
    },
    [],
  );

  return { centers, loading, updatingId, changeStatus };
}