import { getLogLevel } from "@/lib/validation/env";

export type LogLevel = "debug" | "info" | "warn" | "error";
export type SafeMetadataValue =
  string | number | boolean | null | SafeMetadata | SafeMetadataValue[];
export interface SafeMetadata {
  [key: string]: SafeMetadataValue;
}

export interface LogContext {
  requestId?: string;
  tenantId?: string;
  userId?: string;
  action?: string;
  durationMs?: number;
  errorCode?: string;
  metadata?: SafeMetadata;
}

export interface StructuredLogEvent extends LogContext {
  level: LogLevel;
  message: string;
  timestamp: string;
}

const sensitiveKey =
  /password|token|secret|authorization|cookie|api[-_]?key|service[-_]?role|email|phone|address/i;
const redacted = "[REDACTED]";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function redactSafeMetadata(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSafeMetadata);
  if (!isRecord(value)) return value;

  return Object.fromEntries(
    Object.entries(value).map(([key, nestedValue]) => [
      key,
      sensitiveKey.test(key) ? redacted : redactSafeMetadata(nestedValue),
    ]),
  );
}

const levelRank: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function write(level: LogLevel, message: string, context: LogContext = {}): void {
  if (levelRank[level] < levelRank[getLogLevel()]) return;

  const event: StructuredLogEvent = {
    level,
    message,
    timestamp: new Date().toISOString(),
    ...context,
    metadata: context.metadata ? (redactSafeMetadata(context.metadata) as SafeMetadata) : undefined,
  };

  const serialized = JSON.stringify(event);
  if (level === "error") console.error(serialized);
  else if (level === "warn") console.warn(serialized);
  else console.log(serialized);
}

export const logger = {
  debug: (message: string, context?: LogContext) => write("debug", message, context),
  info: (message: string, context?: LogContext) => write("info", message, context),
  warn: (message: string, context?: LogContext) => write("warn", message, context),
  error: (message: string, context?: LogContext) => write("error", message, context),
};
