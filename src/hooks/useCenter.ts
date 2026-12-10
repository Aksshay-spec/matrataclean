// src/hooks/useCenter.ts
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/apiError";
import { centerService } from "@/services/centerService";
import type { Center } from "@/types/center";

/**
 * Loads one center for the edit screen. If it can't be loaded (missing id,
 * unknown center, network error) it shows a message and goes back to the list.
 */
export function useCenter(id: string | undefined) {
  const navigate = useNavigate();
  const [center, setCenter] = useState<Center | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) {
      toast.error("No center specified");
      navigate("/centers");
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const loaded = await centerService.findById(id);
        if (cancelled) return;

        if (!loaded) {
          toast.error("Center not found");
          navigate("/centers");
          return;
        }
        setCenter(loaded);
      } catch (error) {
        if (cancelled) return;
        toast.error(getApiErrorMessage(error, "Failed to load center"));
        navigate("/centers");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, navigate]);

  return { center, loading };
}