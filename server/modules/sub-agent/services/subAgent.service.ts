// server/modules/sub-agent/services/subAgent.service.ts
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { SUB_AGENT_EVENTS } from "../../../shared/logger/events/subAgent.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import type {
  CreateSubAgentInput,
  UpdateSubAgentInput,
} from "../types/subAgent.types";

const SUB_AGENT_ROLE = "SUB_AGENT" as const;
const SALT_ROUNDS = 10;

/**
 * Strips passwordHash before returning a user row to the caller, and
 * flattens the separate SubAgentBusinessRule relation onto the summary
 * as `commissionPerDonor`.
 */
function toSummary(user: any) {
  const { passwordHash, subAgentBusinessRule, ...rest } = user;
  return {
    ...rest,
    commissionPerDonor: subAgentBusinessRule?.commissionPerDonor ?? null,
  };
}

const SUB_AGENT_INCLUDE = { subAgentBusinessRule: true } as const;

class SubAgentService {
  /**
   * Create Sub-Agent
   * Stored directly on the User table (role = SUB_AGENT) — there's no
   * separate SubAgent table yet. If one is added later, this is the seam
   * to migrate. Password is supplied by the admin at creation time
   * (no auto-generation).
   *
   * address/state/city are plain columns on User (see prisma schema) —
   * added specifically for Sub-Agent per client requirement, but placed
   * on User since that's where Sub-Agent data currently lives.
   *
   * A SubAgentBusinessRule row is created alongside the user, in the same
   * transaction, holding the commission-per-donor rate. This is
   * intentionally a separate table from Center's BusinessRule — the two
   * have nothing in common and shouldn't be coupled.
   */
  async createSubAgent(payload: CreateSubAgentInput, requestId?: string) {
    const id = randomUUID();
    const displayCode = generateDisplayCode(id, "SUBAGENT");
    const passwordHash = await bcrypt.hash(payload.password, SALT_ROUNDS);

    try {
      const subAgent = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            id,
            displayCode,
            name: payload.name,
            email: payload.email,
            phoneNumber: payload.phoneNumber,
            address: payload.address,
            state: payload.state,
            city: payload.city,
            passwordHash,
            role: SUB_AGENT_ROLE,
            mustResetPassword: true,
          },
        });

        await tx.subAgentBusinessRule.create({
          data: {
            subAgentId: user.id,
            commissionPerDonor: payload.commissionPerDonor,
          },
        });

        return tx.user.findUniqueOrThrow({
          where: { id: user.id },
          include: SUB_AGENT_INCLUDE,
        });
      });

      await logger.logSuccess({
        module: "SUB_AGENT",
        event: SUB_AGENT_EVENTS.CREATE_SUB_AGENT,
        message: "Sub-Agent Created Successfully",
        requestId,
        metadata: {
          subAgentId: subAgent.id,
          displayCode: subAgent.displayCode,
          commissionPerDonor: payload.commissionPerDonor,
        },
      });

      return toSummary(subAgent);
    } catch (error: any) {
      if (error.code === "P2002") {
        await logger.logFailed({
          module: "SUB_AGENT",
          event: SUB_AGENT_EVENTS.DUPLICATE_CONTACT,
          message: "Duplicate email or phone number",
          requestId,
          metadata: { email: payload.email, phoneNumber: payload.phoneNumber },
        });
        throw new Error("CONTACT_ALREADY_EXISTS");
      }
      throw error;
    }
  }

  /**
   * Existence-only check across email/phoneNumber, used by the frontend
   * before submit — mirrors donorService.checkAadhaarExists.
   */
  async checkContactExists(
    email?: string,
    phoneNumber?: string,
  ): Promise<boolean> {
    if (!email && !phoneNumber) return false;

    const or: any[] = [];
    if (email) or.push({ email });
    if (phoneNumber) or.push({ phoneNumber });

    const user = await prisma.user.findFirst({
      where: { OR: or },
      select: { id: true },
    });
    return !!user;
  }

  /** ADMIN — every sub-agent in the system, with their commission rule. */
  async getAllSubAgents() {
    const subAgents = await prisma.user.findMany({
      where: { role: SUB_AGENT_ROLE },
      orderBy: { createdAt: "desc" },
      include: SUB_AGENT_INCLUDE,
    });
    return subAgents.map(toSummary);
  }

  async getSubAgentById(id: string) {
    const subAgent = await prisma.user.findFirst({
      where: { id, role: SUB_AGENT_ROLE },
      include: SUB_AGENT_INCLUDE,
    });
    return subAgent ? toSummary(subAgent) : null;
  }

  /**
   * Updates the User row (name/email/phone/address/state/city/isActive)
   * and, if `commissionPerDonor` is present in the payload, upserts the
   * SubAgentBusinessRule row too — both in one transaction so they can't
   * drift apart.
   */
  async updateSubAgent(
    id: string,
    payload: UpdateSubAgentInput,
    requestId?: string,
  ) {
    const existing = await prisma.user.findFirst({
      where: { id, role: SUB_AGENT_ROLE },
    });
    if (!existing) throw new Error("SUB_AGENT_NOT_FOUND");

    const { commissionPerDonor, ...userPayload } = payload;

    try {
      const subAgent = await prisma.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id },
          data: { ...userPayload },
        });

        if (commissionPerDonor !== undefined) {
          await tx.subAgentBusinessRule.upsert({
            where: { subAgentId: id },
            update: { commissionPerDonor },
            create: { subAgentId: id, commissionPerDonor },
          });
        }

        return tx.user.findUniqueOrThrow({
          where: { id: updated.id },
          include: SUB_AGENT_INCLUDE,
        });
      });

      await logger.logAudit({
        module: "SUB_AGENT",
        event: SUB_AGENT_EVENTS.UPDATE_SUB_AGENT,
        message: "Sub-Agent Updated",
        requestId,
        metadata: { subAgentId: subAgent.id },
      });

      return toSummary(subAgent);
    } catch (error: any) {
      if (error.code === "P2002") {
        throw new Error("CONTACT_ALREADY_EXISTS");
      }
      throw error;
    }
  }
}

export const subAgentService = new SubAgentService();