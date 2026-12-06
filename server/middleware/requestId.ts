// server/middleware/requestId.ts
import { randomUUID } from "crypto";
import type { Request, Response, NextFunction } from "express";

/**
 * Gives every request a unique id. It is used by the loggers and returned in
 * the `X-Request-Id` response header so a failing request can be traced
 * through the logs.
 */
export function requestId(req: Request, res: Response, next: NextFunction) {
  req.requestId = randomUUID();
  res.setHeader("X-Request-Id", req.requestId);
  next();
}