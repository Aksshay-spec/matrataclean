// server/modules/inhouse-member/errors/inhouseMember.errors.ts
import { HttpError } from "../../../shared/errors/HttpError";

/**
 * Every expected in-house-member failure in one place: the HTTP status and
 * the message the client sees. Services `throw inhouseMemberErrors.xxx()`;
 * the global `errorHandler` turns it into the response.
 */
export const inhouseMemberErrors = {
  memberNotFound: () => new HttpError(404, "Member not found."),

  subAgentNotFound: () => new HttpError(404, "Sub-Agent not found."),

  agentNotFound: () => new HttpError(404, "Agent not found."),

  contactAlreadyExists: () =>
    new HttpError(
      409,
      "An account with this email or phone number already exists.",
    ),

  alreadyAssignedToAnotherAgent: () =>
    new HttpError(
      409,
      "This Sub-Agent is already assigned to a different Agent and cannot be reassigned.",
    ),
};