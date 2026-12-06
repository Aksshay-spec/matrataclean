//server/shared/logger/middleware/errorLogger.ts
import { logger } from "../logger";

import { SYSTEM_EVENTS } from "../events/system.events";

interface ErrorLogParams {
  error: Error;
  requestId?: string;
}

export async function errorLogger({
  error,
  requestId,
}: ErrorLogParams) {
  await logger.logFailed({
    module: "SYSTEM",

    event: SYSTEM_EVENTS.INTERNAL_ERROR,

    message: error.message,

    requestId,

    metadata: {
      stack: error.stack,
    },
  });
}