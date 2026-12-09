// src/hooks/useSubAgentAssignment.ts
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/lib/apiError";
import { assignSubAgentService } from "@/services/assignSubAgentService";
import type { AssignableAgent, AssignableSubAgent } from "@/types/assignSubAgent";

const plural = (count: number) => (count === 1 ? "" : "s");

/**
 * Data + the assign action for the "Assign Sub-Agents" page.
 *
 * Splits the Sub-Agents into the ones still open for assignment and the ones
 * that already belong to an Agent. Once assigned a Sub-Agent can never move
 * to another Agent (the server enforces it), so the page only offers the
 * unassigned ones.
 */
export function useSubAgentAssignment() {
  const [agents, setAgents] = useState<AssignableAgent[]>([]);
  const [subAgents, setSubAgents] = useState<AssignableSubAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(false);

  /** Fetches both lists. */
  const fetchAll = useCallback(
    () =>
      Promise.all([
        assignSubAgentService.listAgents(),
        assignSubAgentService.listSubAgents(),
      ]),
    [],
  );

  // Initial load.
  useEffect(() => {
    let cancelled = false;

    fetchAll()
      .then(([agentList, subAgentList]) => {
        if (cancelled) return;
        setAgents(agentList);
        setSubAgents(subAgentList);
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(getApiErrorMessage(error, "Failed to load agents / sub-agents"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  /** Reloads both lists (used after assigning). */
  const reload = useCallback(async () => {
    try {
      const [agentList, subAgentList] = await fetchAll();
      setAgents(agentList);
      setSubAgents(subAgentList);
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to load agents / sub-agents"));
    }
  }, [fetchAll]);

  const unassigned = useMemo(
    () => subAgents.filter((subAgent) => !subAgent.assignedAgentId),
    [subAgents],
  );
  const assigned = useMemo(
    () => subAgents.filter((subAgent) => !!subAgent.assignedAgentId),
    [subAgents],
  );

  /**
   * Places each Sub-Agent under the Agent. One request per Sub-Agent: every
   * assignment is its own permanent decision and can fail on its own (e.g.
   * someone else claimed it since the list was loaded).
   * Resolves to true when at least one assignment worked.
   */
  const assign = useCallback(
    async (subAgentIds: string[], agentId: string): Promise<boolean> => {
      setAssigning(true);
      try {
        const results = await Promise.allSettled(
          subAgentIds.map((id) => assignSubAgentService.assign(id, agentId)),
        );

        const succeeded = results.filter((r) => r.status === "fulfilled").length;
        const failures = results.filter(
          (r): r is PromiseRejectedResult => r.status === "rejected",
        );

        if (succeeded > 0) {
          toast.success(
            `${succeeded} sub-agent${plural(succeeded)} assigned successfully.`,
          );
        }
        if (failures.length > 0) {
          const reason = getApiErrorMessage(failures[0].reason, "Please try again.");
          toast.error(
            `${failures.length} sub-agent${plural(failures.length)} could not be assigned. ${reason}`,
          );
        }

        await reload();
        return succeeded > 0;
      } finally {
        setAssigning(false);
      }
    },
    [reload],
  );

  return { agents, unassigned, assigned, loading, assigning, assign };
}