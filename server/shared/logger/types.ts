//server/shared/logger/type.ts
export type LogLevel =
  | "SUCCESS"
  | "FAILED"
  | "AUDIT"
  | "SYSTEM";
export interface LogEntry {
  id: string;
  timestamp: string;

  level: LogLevel;

  module: string;
  event: string;
  message: string;

  requestId?: string;
  userId?: string;
  role?: string;
  ipAddress?: string;
  userAgent?: string;

  metadata?: Record<string, unknown>;

  // -----------------------------
  // Auto Enrichment (Backward Compatible)
  // -----------------------------
  environment?: string;
  sessionId?: string;
  pid?: number;
  server?: string;
}