// server/middleware/notFound.ts
import type { Request, Response, NextFunction } from "express";
import { HttpError } from "../shared/errors/HttpError";

/**
 * Runs when no route matched. Hands a 404 to the global `errorHandler`
 * (before this it ended up as a 500 "internal error").
 */
export function notFound(req: Request, _res: Response, next: NextFunction) {
  next(new HttpError(404, `Route not found: ${req.originalUrl}`));
}