// server/modules/agent/services/agent.service.ts
import { randomUUID } from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../../../config/db";
import { logger } from "../../../shared/logger/logger";
import { AGENT_EVENTS } from "../../../shared/logger/events/agent.events";
import { generateDisplayCode } from "../../../shared/utils/generateDisplayCode";
import type { CreateAgentInput, UpdateAgentInput } from "../types/agent.types";

const AGENT_ROLE = "AGENT" as const;
const SALT_ROUNDS = 10;

/** Strips passwordHash before returning a user row to the caller. */
function toSummary(user: any) {
  const { passwordHash, ...rest } = user;
  return rest;
}

class AgentService {
  /**
   * Create Agent
   * Stored directly on the User table (role = AGENT) — there's no separate
   * Agent table yet. If one is added later, this is the seam to migrate.
   * Password is supplied by the admin at creation time (no auto-generation).
   */
  async createAgent(payload: CreateAgentInput, requestId?: string) {
    const id = randomUUID();
    const displayCode = generateDisplayCode(id, "AGENT");
    const passwordHash = await bcrypt.hash(payload.password, SALT_ROUNDS);

    try {
      const agent = await prisma.user.create({
        data: {
          id,
          displayCode,
          name: payload.name,
          email: payload.email,
          phoneNumber: payload.phoneNumber,
          passwordHash,
          role: AGENT_ROLE,
          mustResetPassword: true,
        },
      });

      await logger.logSuccess({
        module: "AGENT",
        event: AGENT_EVENTS.CREATE_AGENT,
        message: "Agent Created Successfully",
        requestId,
        metadata: { agentId: agent.id, displayCode: agent.displayCode },
      });

      return toSummary(agent);
    } catch (error: any) {
      if (error.code === "P2002") {
        await logger.logFailed({
          module: "AGENT",
          event: AGENT_EVENTS.DUPLICATE_CONTACT,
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

  /** ADMIN — every agent in the system. */
  async getAllAgents() {
    const agents = await prisma.user.findMany({
      where: { role: AGENT_ROLE },
      orderBy: { createdAt: "desc" },
    });
    return agents.map(toSummary);
  }

  async getAgentById(id: string) {
    const agent = await prisma.user.findFirst({
      where: { id, role: AGENT_ROLE },
    });
    return agent ? toSummary(agent) : null;
  }

  async updateAgent(
    id: string,
    payload: UpdateAgentInput,
    requestId?: string,
  ) {
    const existing = await prisma.user.findFirst({
      where: { id, role: AGENT_ROLE },
    });
    if (!existing) throw new Error("AGENT_NOT_FOUND");

    try {
      const agent = await prisma.user.update({
        where: { id },
        data: { ...payload },
      });

      await logger.logAudit({
        module: "AGENT",
        event: AGENT_EVENTS.UPDATE_AGENT,
        message: "Agent Updated",
        requestId,
        metadata: { agentId: agent.id },
      });

      return toSummary(agent);
    } catch (error: any) {
      if (error.code === "P2002") {
        throw new Error("CONTACT_ALREADY_EXISTS");
      }
      throw error;
    }
  }
}

export const agentService = new AgentService();