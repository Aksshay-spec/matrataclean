// src/hooks/useMemberList.ts
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/apiError";
import type { MemberApi } from "@/services/memberApi";
import type { InHouseMember } from "@/types/inhouseMember";

/**
 * The member list plus the status change the list page performs on it.
 * `api` is the admin or the agent service (module-level objects, so passing
 * them here never re-triggers the load). `entityLabel` is used in the toast,
 * e.g. "Member" or "Sub-Agent".
 */
export function useMemberList(api: MemberApi, entityLabel: string) {
  const [members, setMembers] = useState<InHouseMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    api
      .list()
      .then((list) => {
        if (!cancelled) setMembers(list);
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(getApiErrorMessage(error, "Failed to load members"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [api]);

  /** Activate / deactivate a member. */
  const changeStatus = useCallback(
    async (memberId: string, isActive: boolean) => {
      setUpdatingId(memberId);
      try {
        const updated = await api.updateStatus(memberId, isActive);
        setMembers((prev) =>
          prev.map((member) =>
            member.id === memberId
              ? { ...member, isActive: updated.isActive }
              : member,
          ),
        );
        toast.success(
          `${entityLabel} status updated to ${isActive ? "ACTIVE" : "INACTIVE"}.`,
        );
      } catch (error) {
        toast.error(getApiErrorMessage(error, "Failed to update status"));
      } finally {
        setUpdatingId(null);
      }
    },
    [api, entityLabel],
  );

  return { members, loading, updatingId, changeStatus };
}