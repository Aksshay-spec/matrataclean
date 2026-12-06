// server/modules/donor/services/subagentAddDonor.service.ts
import { randomUUID } from "crypto";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import type {
  CreateSubAgentDonorInput,
} from "../types/subAgentDonor.types";

// Local event names — kept self-contained in this module rather than
// piggy-backing on DONOR_EVENTS, since this is a distinct entity.
const SUB_AGENT_DONOR_EVENTS = {
  CREATE: "SUB_AGENT_DONOR_CREATE",
  CREATE_FAILED: "SUB_AGENT_DONOR_CREATE_FAILED",
} as const;

const REQUEST_INCLUDE = {
  request: {
    select: { id: true, displayCode: true, status: true, bloodGroup: true },
  },
} as const;

const CENTER_INCLUDE = {
  center: {
    select: { id: true, centerName: true, displayCode: true },
  },
} as const;

const SUB_AGENT_INCLUDE = {
  subAgent: {
    select: { id: true, name: true, displayCode: true },
  },
} as const;

class SubAgentAddDonorService {
  /**
   * Creates a SubAgentDonor row. centerId and bloodGroup are pulled from
   * the DonorRequest itself (never from the client) — this is what
   * "center Id from which this request raised" / "blood group for which
   * this request raised" means: derived, not submitted.
   */
  async createSubAgentDonor(
    payload: CreateSubAgentDonorInput,
    subAgentId: string,
    requestId?: string,
  ) {
    const request = await prisma.donorRequest.findUnique({
      where: { id: payload.requestId },
      select: { id: true, centerId: true, bloodGroup: true },
    });

    if (!request) {
      throw new Error("DONOR_REQUEST_NOT_FOUND");
    }

    try {
      const id = randomUUID();
      const displayCode = generateDisplayCode(id, "SUBDONOR");

      const subAgentDonor = await prisma.subAgentDonor.create({
        data: {
          id,
          displayCode,
          fullName: payload.fullName,
          aadhaarNumber: payload.aadhaarNumber,
          mobileNumber: payload.mobileNumber,
          requestId: request.id,
          centerId: request.centerId,
          bloodGroup: request.bloodGroup,
          subAgentId,
        },
        include: {
          ...REQUEST_INCLUDE,
          ...CENTER_INCLUDE,
        },
      });

      await logger.logSuccess({
        module: "SUB_AGENT_DONOR",
        event: SUB_AGENT_DONOR_EVENTS.CREATE,
        message: "Sub-Agent Donor Created Successfully",
        requestId,
        metadata: {
          subAgentDonorId: subAgentDonor.id,
          displayCode: subAgentDonor.displayCode,
          requestId: request.id,
          centerId: request.centerId,
          bloodGroup: request.bloodGroup,
          subAgentId,
        },
      });

      return subAgentDonor;
    } catch (error: any) {
      await logger.logFailed({
        module: "SUB_AGENT_DONOR",
        event: SUB_AGENT_DONOR_EVENTS.CREATE_FAILED,
        message: `Failed to create sub-agent donor: ${error.message}`,
        requestId,
        metadata: { subAgentId, requestId: payload.requestId },
      });
      throw error;
    }
  }

  /** Sub-agent's own view: donors THEY personally added. */
  async getBySubAgentId(subAgentId: string) {
    return prisma.subAgentDonor.findMany({
      where: { subAgentId },
      include: { ...REQUEST_INCLUDE, ...CENTER_INCLUDE },
      orderBy: { createdAt: "desc" },
    });
  }

  /** ADMIN — every sub-agent-added donor in the system. */
  async getAll() {
    return prisma.subAgentDonor.findMany({
      include: { ...REQUEST_INCLUDE, ...CENTER_INCLUDE, ...SUB_AGENT_INCLUDE },
      orderBy: { createdAt: "desc" },
    });
  }

  /** CENTER — sub-agent-added donors for requests raised by this center. */
  async getByCenterId(centerId: string) {
    return prisma.subAgentDonor.findMany({
      where: { centerId },
      include: { ...REQUEST_INCLUDE, ...SUB_AGENT_INCLUDE },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * AGENT — donors added by this Agent's OWN Sub-Agents only. Scoped via
   * the sub-agent's `assignedAgentId` (the same field that determines
   * "which Agent owns this Sub-Agent" on the /agent/sub-agents list), so
   * a donor only shows up here if the Sub-Agent who added it is
   * currently assigned to this Agent.
   */
  async getForAgent(agentId: string) {
    return prisma.subAgentDonor.findMany({
      where: { subAgent: { assignedAgentId: agentId } },
      include: { ...REQUEST_INCLUDE, ...CENTER_INCLUDE, ...SUB_AGENT_INCLUDE },
      orderBy: { createdAt: "desc" },
    });
  }

  /**
   * NEW — AGENT: advances a donor's call-tracking status. Enforces a
   * strict one-way progression:
   *   null (unmarked) -> CALL_DONE -> FOLLOW_UP
   * Once FOLLOW_UP is set, no further changes are accepted. Skipping
   * straight to FOLLOW_UP from null, or trying to move backwards, is
   * rejected — this is the real guard; the frontend disabling buttons
   * is just a UX reflection of this rule.
   */
  async updateCallStatus(
    id: string,
    status: "CALL_DONE" | "FOLLOW_UP",
    changedById?: string,
    requestId?: string,
  ) {
    const existing = await prisma.subAgentDonor.findUnique({
      where: { id },
      select: { id: true, callStatus: true },
    });
    if (!existing) throw new Error("SUB_AGENT_DONOR_NOT_FOUND");

    const allowedNext: Record<string, "CALL_DONE" | "FOLLOW_UP" | null> = {
      // current -> only-allowed-next
      NULL: "CALL_DONE",
      CALL_DONE: "FOLLOW_UP",
      FOLLOW_UP: null, // locked — no further transitions
    };

    const currentKey = existing.callStatus ?? "NULL";
    const nextAllowed = allowedNext[currentKey];

    if (!nextAllowed || nextAllowed !== status) {
      throw new Error("INVALID_CALL_STATUS_TRANSITION");
    }

    const updated = await prisma.subAgentDonor.update({
      where: { id },
      data: {
        callStatus: status,
        callStatusUpdatedAt: new Date(),
        callStatusUpdatedById: changedById,
      },
      include: { ...REQUEST_INCLUDE, ...CENTER_INCLUDE, ...SUB_AGENT_INCLUDE },
    });

    await logger.logAudit({
      module: "SUB_AGENT_DONOR",
      event: "SUB_AGENT_DONOR_CALL_STATUS_UPDATED",
      message: "Sub-Agent Donor Call Status Updated",
      requestId,
      metadata: {
        subAgentDonorId: id,
        oldStatus: existing.callStatus,
        newStatus: status,
        changedById,
      },
    });

    return updated;
  }
}

export const subAgentAddDonorService = new SubAgentAddDonorService();