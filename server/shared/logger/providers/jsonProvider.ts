import { promises as fs } from "node:fs";
import path from "node:path";

import type { LoggerProvider } from "./loggerProvider";
import type { LogEntry } from "../types";

export class JsonProvider implements LoggerProvider {
  /**
   * Logger Base Path
   *
   * Priority:
   * 1. LOGGER_PATH
   * 2. Production Path
   * 3. Development Path
   */
  private readonly basePath =
    process.env.LOGGER_PATH ||
    (process.env.NODE_ENV === "production"
      ? "/home/u838345501/matrata-logs"
      : path.resolve(process.cwd(), "logs"));

  /**
   * Public getter
   */
  getBasePath(): string {
    return this.basePath;
  }

  /**
   * IST Date
   *
   * Used for daily log file name.
   */
  private getISTDate(): string {
    const parts = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const day = parts.find((p) => p.type === "day")?.value ?? "01";
    const month = parts.find((p) => p.type === "month")?.value ?? "01";
    const year = parts.find((p) => p.type === "year")?.value ?? "1970";

    return `${year}-${month}-${day}`;
  }

  /**
   * Decide folder automatically.
   *
   * No changes required in controllers/services.
   */
  private resolveFolder(entry: LogEntry): string {
    const module = (entry.module ?? "").toUpperCase();
    const event = (entry.event ?? "").toUpperCase();

    /**
     * Startup
     */
    if (
      event === "SERVER_STARTED" ||
      event === "SERVER_STOPPED" ||
      event === "DATABASE_CONNECTED" ||
      event === "DATABASE_DISCONNECTED"
    ) {
      return "startup";
    }

    /**
     * HTTP Request
     */
    if (
      event === "REQUEST_RECEIVED" ||
      event === "REQUEST_COMPLETED"
    ) {
      return "request";
    }

    /**
     * Error
     */
    if (
      event === "INTERNAL_ERROR" ||
      event.includes("ERROR") ||
      event.includes("EXCEPTION")
    ) {
      return "error";
    }

    /**
     * Cron
     */
    if (
      event.includes("CRON")
    ) {
      return "cron";
    }

    /**
     * SafeTree
     *
     * Future events:
     * SAFETREE_REQUEST
     * SAFETREE_RESPONSE
     * SAFETREE_ERROR
     */
    if (
      event.startsWith("SAFETREE")
    ) {
      return "safetree";
    }

    /**
     * Cashfree
     *
     * Future events:
     * CASHFREE_REQUEST
     * CASHFREE_RESPONSE
     * CASHFREE_WEBHOOK
     */
    if (
      event.startsWith("CASHFREE")
    ) {
      return "cashfree";
    }

    /**
     * Module Routing
     */

    switch (module) {
      case "AUTH":
        return "auth";

      case "CENTER":
        return "center";

      case "DONOR":
        return "donor";

      case "PAYMENT":
        return "payment";

      case "REQUEST_DOCUMENT":
        return "request-document";

      case "AGENT":
        return "agent";

      case "SUB_AGENT":
        return "sub-agent";

      case "INHOUSE_MEMBER":
        return "inhouse-member";
    }

    /**
     * Existing Logger Levels
     */

    switch (entry.level) {
      case "SUCCESS":
        return "success";

      case "FAILED":
        return "failed";

      case "AUDIT":
        return "audit";

      default:
        return "system";
    }
  }

  /**
   * Append Only JSONL Writer
   */
  async write(entry: LogEntry): Promise<void> {
    const folder = this.resolveFolder(entry);

    const folderPath = path.join(
      this.basePath,
      folder
    );

    await fs.mkdir(folderPath, {
      recursive: true,
    });

    const filePath = path.join(
      folderPath,
      `${this.getISTDate()}.log`
    );

    await fs.appendFile(
      filePath,
      JSON.stringify(entry) + "\n",
      "utf8"
    );
  }
}