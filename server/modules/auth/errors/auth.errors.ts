// server/modules/auth/errors/auth.errors.ts
import { HttpError } from "../../../shared/errors/HttpError";

/**
 * Every expected auth failure in one place: the HTTP status and the message
 * the client sees. Services `throw authErrors.xxx()`; the global
 * `errorHandler` turns it into the response — controllers need no mapping.
 */
export const authErrors = {
  invalidCredentials: () =>
    new HttpError(401, "Invalid email or password."),

  accountInactive: () =>
    new HttpError(403, "Your account has been deactivated."),

  /** Center registered but not yet approved by an admin. */
  accountPending: () =>
    new HttpError(
      403,
      "Your account is not activated yet. Please wait for admin approval.",
    ),

  invalidRefreshToken: () =>
    new HttpError(401, "Invalid or expired refresh token."),

  invalidResetToken: () =>
    new HttpError(400, "This reset link is invalid or has expired."),

  duplicateAccount: () =>
    new HttpError(409, "Email or phone number already exists."),

  userNotFound: () => new HttpError(404, "User not found."),
};