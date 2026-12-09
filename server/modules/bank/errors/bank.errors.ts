// server/modules/bank/errors/bank.errors.ts
import { HttpError } from "../../../shared/errors/HttpError";

/**
 * Every expected bank failure in one place: the HTTP status and the message
 * the client sees. Services / controllers `throw bankErrors.xxx()`; the global
 * `errorHandler` turns it into the response.
 */
export const bankErrors = {
  bankNotFound: () => new HttpError(404, "Bank not found."),

  contactAlreadyExists: () =>
    new HttpError(
      409,
      "An account with this email or phone number already exists.",
    ),

  invalidFileType: () =>
    new HttpError(400, "Signature and stamp must be JPG or PNG images."),

  uploadFailed: () =>
    new HttpError(
      502,
      "Failed to upload files to storage. Please try again.",
    ),
};