//server/shared/logger/providers/loggerProvider.ts
import type { LogEntry } from "../types";

export interface LoggerProvider {
  write(entry: LogEntry): Promise<void>;
}