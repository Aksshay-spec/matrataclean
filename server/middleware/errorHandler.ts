// server/middleware/errorHandler.ts
import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { env } from "../config/env";
import { HttpError } from "../shared/errors/HttpError";
import { errorLogger } from "../shared/logger/middleware/errorLogger";

const IS_PRODUCTION = env.NODE_ENV === "production";

/**
 * Status code of errors raised by Express itself / body-parser
 * (e.g. malformed JSON body -> 400). Returns undefined for everything else.
 */
function getClientErrorStatus(error: unknown): number | undefined {
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === "number" && status >= 400 && status < 500
    ? status
    : undefined;
}

/**
 * Global error handler — the single place where errors become HTTP responses.
 *
 *  - ZodError       -> 400 with the first validation message
 *  - HttpError      -> its own status code and message
 *  - 4xx from Express (bad JSON, payload too large ...) -> that status
 *  - anything else  -> logged, then 500. The real message is hidden in
 *                      production so internals are never leaked.
 *
 * Every response has the same shape: { success, message, requestId }.
 */
export async function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) {
  // The response has already started; let Express close the connection.
  if (res.headersSent) {
    return next(error);
  }

  const requestId = req.requestId;

  if (error instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: error.issues[0]?.message ?? "Invalid request.",
      requestId,
    });
  }

  if (error instanceof HttpError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
      requestId,
    });
  }

  const clientStatus = getClientErrorStatus(error);
  if (clientStatus) {
    return res.status(clientStatus).json({
      success: false,
      message: (error as Error).message || "Invalid request.",
      requestId,
    });
  }

  // Unexpected error -> log it, but never let a logging failure break the reply.
  const unexpected =
    error instanceof Error ? error : new Error(String(error));

  try {
    await errorLogger({ error: unexpected, requestId });
  } catch (loggingError) {
    console.error("[errorHandler] failed to log error:", loggingError);
  }

  return res.status(500).json({
    success: false,
    message: IS_PRODUCTION ? "Internal server error." : unexpected.message,
    requestId,
  });
}