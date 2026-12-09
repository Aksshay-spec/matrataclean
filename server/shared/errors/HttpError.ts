// server/shared/errors/HttpError.ts

/**
 * An "expected" error that carries its own HTTP status code.
 *
 * Throw it from a service or controller when you already know which status
 * the client should get (401, 403, 404, 409 ...). The global `errorHandler`
 * turns it into `{ success: false, message }` with that status, and does NOT
 * log it as an internal server error.
 *
 *   throw new HttpError(404, "User not found.");
 */
export class HttpError extends Error {
  readonly statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
  }
}