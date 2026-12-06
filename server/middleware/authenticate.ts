// server/middleware/authenticate.ts
import type { Request, Response, NextFunction } from "express";
import type { UserRole } from "@prisma/client";
import type { AuthTokenPayload } from "../modules/auth/types/auth.types";
import { verifyAccessToken } from "../modules/auth/utils/jwt";

declare global {
  namespace Express {
    interface Request {
      user?: AuthTokenPayload;
      requestId?: string;
    }
  }
}

function unauthorized(res: Response, message: string) {
  return res.status(401).json({ success: false, message });
}

/**
 * Requires a valid access token (`Authorization: Bearer <token>`).
 * On success the decoded `{ userId, role }` is available as `req.user`.
 */
export function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return unauthorized(res, "Unauthorized. No token provided.");
  }

  const token = header.slice(7).trim();
  if (!token) {
    return unauthorized(res, "Unauthorized. No token provided.");
  }

  try {
    req.user = verifyAccessToken(token);
    return next();
  } catch {
    return unauthorized(res, "Unauthorized. Invalid or expired token.");
  }
}

/**
 * Allows only the given roles. Must be used AFTER `authenticate`.
 *
 *   router.post("/", authenticate, authorize("ADMIN"), handler);
 */
export function authorize(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return unauthorized(res, "Unauthorized.");
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Forbidden. Insufficient permissions.",
      });
    }
    return next();
  };
}