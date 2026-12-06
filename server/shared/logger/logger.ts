import { v4 as uuidv4 } from "uuid";
import os from "node:os";

import { JsonProvider } from "./providers/jsonProvider";
import type { LogEntry } from "./types";

class Logger {
  private readonly provider = new JsonProvider();

  /**
   * Generated once every server start.
   */
  private readonly sessionId = uuidv4();

  /**
   * Environment
   */
  private readonly environment =
    process.env.NODE_ENV ?? "development";

  /**
   * Hostname
   */
  private readonly server =
    process.env.SERVER_NAME ??
    os.hostname();

  /**
   * IST Timestamp
   */
  private getISTTimestamp(): string {
    return (
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      })
        .format(new Date())
        .replace(",", "")
        .replace(
          /^(\d{2})\/(\d{2})\/(\d{4})/,
          "$3-$2-$1"
        ) + " IST"
    );
  }

  /**
   * Internal Writer
   *
   * Existing APIs remain unchanged.
   */
  private async write(
    entry: Omit<LogEntry, "id" | "timestamp">
  ) {
    await this.provider.write({
      id: uuidv4(),

      timestamp: this.getISTTimestamp(),

      environment: this.environment,

      sessionId: this.sessionId,

      pid: process.pid,

      server: this.server,

      ...entry,
    });
  }

  async logSuccess(
    entry: Omit<
      LogEntry,
      "id" | "timestamp" | "level"
    >
  ) {
    await this.write({
      level: "SUCCESS",
      ...entry,
    });
  }

  async logFailed(
    entry: Omit<
      LogEntry,
      "id" | "timestamp" | "level"
    >
  ) {
    await this.write({
      level: "FAILED",
      ...entry,
    });
  }

  async logAudit(
    entry: Omit<
      LogEntry,
      "id" | "timestamp" | "level"
    >
  ) {
    await this.write({
      level: "AUDIT",
      ...entry,
    });
  }

  async logSystem(
    entry: Omit<
      LogEntry,
      "id" | "timestamp" | "level"
    >
  ) {
    await this.write({
      level: "SYSTEM",
      ...entry,
    });
  }

  /**
   * Startup Helper
   */
  getSessionId(): string {
    return this.sessionId;
  }

  /**
   * Startup Helper
   */
  getLoggerPath(): string {
    return this.provider.getBasePath();
  }
}

export const logger = new Logger();