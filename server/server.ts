import app from "./app";
import { prisma } from "./config/db";
import { env } from "./config/env";

import { logger } from "./shared/logger/logger";
import { SYSTEM_EVENTS } from "./shared/logger/events/system.events";

import "./modules/requestDocument/cron/policyStatusCron";
import "./modules/policyCharge/cron/policyChargeStatusCron"

async function bootstrap() {
  try {
    /**
     * Database Connection
     */
    await prisma.$connect();

    console.log("✅ Database Connected");

    await logger.logSystem({
      module: "SYSTEM",
      event: SYSTEM_EVENTS.DATABASE_CONNECTED,
      message: "Database connected successfully.",
      metadata: {
        database: "PostgreSQL",
      },
    });

    /**
     * Start Server
     */
    app.listen(env.PORT, "0.0.0.0", async () => {
      console.log(`🚀 Server running on port ${env.PORT}`);

      await logger.logSystem({
        module: "SYSTEM",
        event: SYSTEM_EVENTS.SERVER_STARTED,
        message: "Server started successfully.",
        metadata: {
          port: env.PORT,
          nodeVersion: process.version,
          environment: process.env.NODE_ENV ?? "development",
          pid: process.pid,
          loggerPath: logger.getLoggerPath(),
          sessionId: logger.getSessionId(),
        },
      });
    });
  } catch (error) {
    console.error("❌ Failed to start server");
    console.error(error);

    await logger.logFailed({
      module: "SYSTEM",
      event: SYSTEM_EVENTS.INTERNAL_ERROR,
      message: "Server bootstrap failed.",
      metadata: {
        error:
          error instanceof Error
            ? {
                message: error.message,
                stack: error.stack,
              }
            : error,
      },
    });

    process.exit(1);
  }
}

/**
 * Unhandled Promise Rejection
 */
process.on("unhandledRejection", async (reason) => {
  console.error("Unhandled Promise Rejection:", reason);

  await logger.logFailed({
    module: "SYSTEM",
    event: SYSTEM_EVENTS.INTERNAL_ERROR,
    message: "Unhandled Promise Rejection",
    metadata: {
      reason,
    },
  });
});

/**
 * Uncaught Exception
 */
process.on("uncaughtException", async (error) => {
  console.error("Uncaught Exception:", error);

  await logger.logFailed({
    module: "SYSTEM",
    event: SYSTEM_EVENTS.INTERNAL_ERROR,
    message: "Uncaught Exception",
    metadata: {
      message: error.message,
      stack: error.stack,
    },
  });

  process.exit(1);
});

/**
 * Graceful Shutdown
 */
process.on("SIGINT", async () => {
  await logger.logSystem({
    module: "SYSTEM",
    event: SYSTEM_EVENTS.SERVER_STOPPED,
    message: "Server stopped (SIGINT).",
  });

  process.exit(0);
});

process.on("SIGTERM", async () => {
  await logger.logSystem({
    module: "SYSTEM",
    event: SYSTEM_EVENTS.SERVER_STOPPED,
    message: "Server stopped (SIGTERM).",
  });

  process.exit(0);
});

bootstrap();