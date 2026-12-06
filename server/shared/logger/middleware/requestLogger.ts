// server/shared/logger/middleware/requestLogger.ts

import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { logger } from "../logger";
import { SYSTEM_EVENTS } from "../events/system.events";

const MASKED_VALUE = "********";

function isSensitiveKey(key: string): boolean {
  const normalized = key
    .replace(/[-_\s]/g, "")
    .toLowerCase();

  return (
    normalized.endsWith("password") ||
    normalized.includes("token") ||
    normalized.includes("aadhaar") ||
    normalized === "authorization" ||
    normalized === "otp"
  );
}

function maskSensitive(
  value: unknown,
  seen = new WeakSet<object>(),
): unknown {
  if (value === null || value === undefined) {
    return value;
  }

  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (Buffer.isBuffer(value)) {
    return `[BUFFER:${value.length}]`;
  }

  if (value instanceof Date) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) =>
      maskSensitive(item, seen),
    );
  }

  if (typeof value !== "object") {
    return String(value);
  }

  if (seen.has(value)) {
    return "[CIRCULAR]";
  }

  seen.add(value);

  const source = value as Record<string, unknown>;
  const masked: Record<string, unknown> = {};

  for (const [key, item] of Object.entries(source)) {
    if (isSensitiveKey(key)) {
      masked[key] = MASKED_VALUE;
      continue;
    }

    masked[key] = maskSensitive(item, seen);
  }

  return masked;
}

function safelyWriteLog(
  promise: Promise<void>,
): void {
  void promise.catch((error: unknown) => {
    console.error(
      "Request logger failed:",
      error,
    );
  });
}

export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const startTime = process.hrtime.bigint();

  safelyWriteLog(
    logger.logSystem({
      module: "HTTP",

      event: SYSTEM_EVENTS.REQUEST_RECEIVED,

      message: `${req.method} ${req.originalUrl}`,

      requestId: req.requestId,

      userId: req.user?.userId,

      role: req.user?.role,

      ipAddress: req.ip,

      userAgent: req.get("user-agent"),

      metadata: {
        method: req.method,

        url: req.originalUrl,

        path: req.path,

        query: maskSensitive(req.query),

        params: maskSensitive(req.params),

        body: maskSensitive(req.body),
      },
    }),
  );

  res.once("finish", () => {
    const elapsed =
      process.hrtime.bigint() - startTime;

    const responseTimeMs =
      Number(elapsed) / 1_000_000;

    safelyWriteLog(
      logger.logSystem({
        module: "HTTP",

        event: SYSTEM_EVENTS.REQUEST_COMPLETED,

        message: `${req.method} ${req.originalUrl} ${res.statusCode}`,

        requestId: req.requestId,

        /*
         * Authentication middleware runs inside individual
         * API routes, therefore req.user may only be available
         * by the time the response finishes.
         */
        userId: req.user?.userId,

        role: req.user?.role,

        ipAddress: req.ip,

        userAgent: req.get("user-agent"),

        metadata: {
          method: req.method,

          url: req.originalUrl,

          path: req.path,

          statusCode: res.statusCode,

          responseTimeMs:
            Math.round(responseTimeMs * 1000) /
            1000,

          contentLength:
            res.getHeader("content-length"),
        },
      }),
    );
  });

  next();
}