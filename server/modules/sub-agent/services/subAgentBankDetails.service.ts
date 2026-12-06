// server/modules/sub-agent/services/subAgentBankDetails.service.ts
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { SUB_AGENT_EVENTS } from "../../../shared/logger/events/subAgent.events";
import type {
  SubAgentBankDetailsInput,
  SubAgentBankDetailsSummary,
} from "../types/subAgentBankDetails.types";

function toSummary(row: any): SubAgentBankDetailsSummary {
  const { subAgentId, ...rest } = row;
  return rest;
}

class SubAgentBankDetailsService {
  /**
   * Returns every account/UPI entry the sub-agent has ever added,
   * most recent first. No pagination for now — realistically a
   * sub-agent will have a handful of these at most.
   */
  async listBankDetails(
    subAgentId: string,
    requestId?: string,
  ): Promise<SubAgentBankDetailsSummary[]> {
    try {
      const rows = await prisma.subAgentBankDetails.findMany({
        where: { subAgentId },
        orderBy: { createdAt: "desc" },
      });

      await logger.logSuccess({
        module: "SUB_AGENT",
        event: SUB_AGENT_EVENTS.FETCH_BANK_DETAILS,
        message: "Sub-Agent bank details list fetched",
        requestId,
        metadata: { subAgentId, count: rows.length },
      });

      return rows.map(toSummary);
    } catch (error: any) {
      await logger.logFailed({
        module: "SUB_AGENT",
        event: SUB_AGENT_EVENTS.FETCH_BANK_DETAILS_FAILED,
        message: `Failed to fetch Sub-Agent bank details: ${error.message}`,
        requestId,
        metadata: { subAgentId, error: error.message },
      });
      throw error;
    }
  }

  /**
   * Creates a NEW account/UPI entry — there is no update. If this is
   * the sub-agent's first ever entry, it's auto-selected as the
   * withdrawal account so they're never left without one selected.
   */
  async createBankDetails(
    subAgentId: string,
    payload: SubAgentBankDetailsInput,
    requestId?: string,
  ): Promise<SubAgentBankDetailsSummary> {
    try {
      const existingCount = await prisma.subAgentBankDetails.count({
        where: { subAgentId },
      });

      const row = await prisma.subAgentBankDetails.create({
        data: {
          subAgentId,
          ...payload,
          isSelected: existingCount === 0,
        },
      });

      await logger.logAudit({
        module: "SUB_AGENT",
        event: SUB_AGENT_EVENTS.UPDATE_BANK_DETAILS,
        message: "Sub-Agent added a new bank/UPI account",
        requestId,
        metadata: {
          subAgentId,
          accountId: row.id,
          fieldsAdded: Object.keys(payload),
          autoSelected: existingCount === 0,
        },
      });

      return toSummary(row);
    } catch (error: any) {
      await logger.logFailed({
        module: "SUB_AGENT",
        event: SUB_AGENT_EVENTS.UPDATE_BANK_DETAILS_FAILED,
        message: `Failed to add Sub-Agent bank details: ${error.message}`,
        requestId,
        metadata: { subAgentId, error: error.message },
      });
      throw error;
    }
  }

  /**
   * Marks one account as the one to receive commission payouts.
   * Un-selects every other account belonging to the same sub-agent
   * in the same transaction, so exactly one is ever selected.
   */
  async selectBankDetails(
    subAgentId: string,
    accountId: string,
    requestId?: string,
  ): Promise<SubAgentBankDetailsSummary> {
    try {
      const account = await prisma.subAgentBankDetails.findFirst({
        where: { id: accountId, subAgentId },
      });

      if (!account) {
        const err: any = new Error("Account not found for this Sub-Agent.");
        err.statusCode = 404;
        throw err;
      }

      const [, updated] = await prisma.$transaction([
        prisma.subAgentBankDetails.updateMany({
          where: { subAgentId },
          data: { isSelected: false },
        }),
        prisma.subAgentBankDetails.update({
          where: { id: accountId },
          data: { isSelected: true },
        }),
      ]);

      await logger.logAudit({
        module: "SUB_AGENT",
        event: SUB_AGENT_EVENTS.UPDATE_BANK_DETAILS,
        message: "Sub-Agent selected a bank/UPI account for withdrawal",
        requestId,
        metadata: { subAgentId, accountId },
      });

      return toSummary(updated);
    } catch (error: any) {
      await logger.logFailed({
        module: "SUB_AGENT",
        event: SUB_AGENT_EVENTS.UPDATE_BANK_DETAILS_FAILED,
        message: `Failed to select Sub-Agent bank details: ${error.message}`,
        requestId,
        metadata: { subAgentId, accountId, error: error.message },
      });
      throw error;
    }
  }
}

export const subAgentBankDetailsService = new SubAgentBankDetailsService();