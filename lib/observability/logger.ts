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
const strictSensitiveKey =
  /tenant[-_]?id|business[-_]?id|user[-_]?id|actor[-_]?id|customer[-_]?id|source[-_]?identity|source[-_]?record[-_]?id|html|body|content|query|prompt|message|payload|raw|properties|headers|session[-_]?id|ip[-_]?address/i;
const redacted = "[REDACTED]";
const safeLogLabel = /^[a-z][a-z0-9._-]{1,159}$/;
const safeOperationalCode = /^[A-Za-z][A-Za-z0-9._-]{0,79}$/;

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

function redactStrictLogMetadata(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactStrictLogMetadata);
  if (!isRecord(value)) return typeof value === "string" ? redacted : value;

  return Object.fromEntries(
    Object.entries(value).map(([key, nestedValue]) => {
      if (strictSensitiveKey.test(key)) return [key, redacted];
      if (
        key === "functionId" &&
        typeof nestedValue === "string" &&
        safeOperationalCode.test(nestedValue)
      ) {
        return [key, nestedValue];
      }
      if (
        key === "triggeredAt" &&
        typeof nestedValue === "string" &&
        !Number.isNaN(Date.parse(nestedValue))
      ) {
        return [key, nestedValue];
      }
      return [key, redactStrictLogMetadata(nestedValue)];
    }),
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
    message: safeLogLabel.test(message) ? message : "application.error.redacted",
    timestamp: new Date().toISOString(),
    requestId: context.requestId ? redacted : undefined,
    tenantId: context.tenantId ? redacted : undefined,
    userId: context.userId ? redacted : undefined,
    action:
      context.action && safeLogLabel.test(context.action)
        ? context.action
        : context.action && redacted,
    errorCode:
      context.errorCode && safeOperationalCode.test(context.errorCode)
        ? context.errorCode
        : context.errorCode && redacted,
    durationMs:
      typeof context.durationMs === "number" &&
      Number.isFinite(context.durationMs) &&
      context.durationMs >= 0
        ? context.durationMs
        : undefined,
    metadata: context.metadata
      ? (redactStrictLogMetadata(redactSafeMetadata(context.metadata)) as SafeMetadata)
      : undefined,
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
