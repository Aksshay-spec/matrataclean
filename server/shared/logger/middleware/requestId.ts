//server/shared/logger/middleware/requestId.ts
import { v4 as uuidv4 } from "uuid";

import type {
  Request,
  Response,
  NextFunction,
} from "express";

export function requestId(
  req: Request,
  _res: Response,
  next: NextFunction
) {
  req.requestId = uuidv4();

  next();
}