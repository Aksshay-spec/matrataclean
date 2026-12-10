// server/modules/center/errors/center.errors.ts
import { HttpError } from "../../../shared/errors/HttpError";

/**
 * Every expected center failure in one place: the HTTP status and the message
 * the client sees. Services `throw centerErrors.xxx()`; the global
 * `errorHandler` turns it into the response.
 */
export const centerErrors = {
  centerNotFound: () => new HttpError(404, "Center not found."),

  contactAlreadyExists: () =>
    new HttpError(
      409,
      "An account with this email or mobile number already exists.",
    ),

  /** Donor requests / documents still point at this center. */
  centerInUse: () =>
    new HttpError(
      409,
      "This center has donor requests or documents linked to it, so it cannot be deleted. Set its status to INACTIVE instead.",
    ),
};