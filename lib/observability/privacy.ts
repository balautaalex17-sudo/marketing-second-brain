import { z } from "zod";

import { operationalEventSchema, type OperationalEvent } from "./contracts";

export const operationalDataClassValues = [
  "CONTROLLED_ENUM",
  "COUNT",
  "DURATION",
  "TIMESTAMP",
  "NON_REVERSIBLE_HASH",
  "OPAQUE_CORRELATION_ALIAS",
  "PSEUDONYMOUS_SCOPE_ALIAS",
  "STABLE_ERROR_CODE",
  "FORBIDDEN",
] as const;

export type OperationalDataClass = (typeof operationalDataClassValues)[number];

const forbiddenNormalizedKeys = [
  "password",
  "secret",
  "token",
  "key",
  "accesstoken",
  "refreshtoken",
  "authtoken",
  "apikey",
  "servicerole",
  "authorization",
  "cookie",
  "credential",
  "tenantid",
  "tenant",
  "businessid",
  "business",
  "userid",
  "user",
  "actorid",
  "actor",
  "customerid",
  "customer",
  "sourceidentity",
  "sourcerecordid",
  "recordid",
  "identity",
  "sessionid",
  "email",
  "phone",
  "address",
  "ipaddress",
  "displayname",
  "name",
  "url",
  "uri",
  "html",
  "body",
  "content",
  "query",
  "prompt",
  "message",
  "payload",
  "raw",
  "properties",
  "metadata",
  "headers",
  "statement",
  "description",
] as const;

function normalizeKey(key: string): string {
  return key.toLowerCase().replaceAll(/[^a-z0-9]/g, "");
}

export function classifyOperationalField(key: string): OperationalDataClass {
  const normalized = normalizeKey(key);
  if (forbiddenNormalizedKeys.some((forbidden) => normalized.includes(forbidden))) {
    return "FORBIDDEN";
  }
  if (key === "scope_alias") return "PSEUDONYMOUS_SCOPE_ALIAS";
  if (key === "event_id" || key === "correlation_alias") {
    return "OPAQUE_CORRELATION_ALIAS";
  }
  if (key.endsWith("_hash")) return "NON_REVERSIBLE_HASH";
  if (key.endsWith("_at")) return "TIMESTAMP";
  if (key.endsWith("_ms")) return "DURATION";
  if (key.endsWith("_count") || key.endsWith("_planned") || key.endsWith("_processed")) {
    return "COUNT";
  }
  if (key.endsWith("_code") || key.endsWith("_codes")) return "STABLE_ERROR_CODE";
  return "CONTROLLED_ENUM";
}

export interface ForbiddenOperationalField {
  readonly path: string;
  readonly dataClass: "FORBIDDEN";
}

export class OperationalPrivacyError extends Error {
  readonly code = "FORBIDDEN_OPERATIONAL_FIELD" as const;
  readonly fields: readonly ForbiddenOperationalField[];

  constructor(fields: readonly ForbiddenOperationalField[]) {
    super(`Operational event rejected ${fields.length} forbidden field(s).`);
    this.name = "OperationalPrivacyError";
    this.fields = fields;
  }
}

function forbiddenFields(
  value: unknown,
  path: readonly string[],
  seen: WeakSet<object>,
): ForbiddenOperationalField[] {
  if (value === null || typeof value !== "object") return [];
  if (seen.has(value)) return [];
  seen.add(value);

  if (Array.isArray(value)) {
    return value.flatMap((entry, index) => forbiddenFields(entry, [...path, String(index)], seen));
  }

  return Object.entries(value as Readonly<Record<string, unknown>>).flatMap(([key, entry]) => {
    const nextPath = [...path, key];
    const ownIssue: ForbiddenOperationalField[] =
      classifyOperationalField(key) === "FORBIDDEN"
        ? [{ path: nextPath.join("."), dataClass: "FORBIDDEN" }]
        : [];
    return [...ownIssue, ...forbiddenFields(entry, nextPath, seen)];
  });
}

export function assertNoForbiddenOperationalFields(value: unknown): void {
  const fields = forbiddenFields(value, [], new WeakSet());
  if (fields.length > 0) throw new OperationalPrivacyError(fields);
}

function redactValue(value: unknown, seen: WeakSet<object>): unknown {
  if (value === null || typeof value !== "object") return value;
  if (seen.has(value)) return "[REDACTED:CYCLE]";
  seen.add(value);

  if (Array.isArray(value)) return value.map((entry) => redactValue(entry, seen));

  return Object.fromEntries(
    Object.entries(value as Readonly<Record<string, unknown>>).map(([key, entry]) => [
      key,
      classifyOperationalField(key) === "FORBIDDEN"
        ? "[REDACTED:FORBIDDEN_OPERATIONAL_DATA]"
        : redactValue(entry, seen),
    ]),
  );
}

/**
 * This helper is for safe local diagnostics only. Redaction does not make an
 * input emit-worthy; event parsing still rejects every forbidden field.
 */
export function redactRejectedOperationalInput(value: unknown): unknown {
  return redactValue(value, new WeakSet());
}

export interface OperationalRejectionSummary {
  readonly code: "OPERATIONAL_EVENT_REJECTED";
  readonly issue_count: number;
  readonly issue_codes: readonly string[];
}

export function summarizeOperationalRejection(error: unknown): OperationalRejectionSummary {
  if (error instanceof OperationalPrivacyError) {
    return {
      code: "OPERATIONAL_EVENT_REJECTED",
      issue_count: error.fields.length,
      issue_codes: [error.code],
    };
  }
  if (error instanceof z.ZodError) {
    return {
      code: "OPERATIONAL_EVENT_REJECTED",
      issue_count: error.issues.length,
      issue_codes: [
        ...new Set(error.issues.map((issue) => `SCHEMA_${issue.code.toUpperCase()}`)),
      ].sort(),
    };
  }
  return {
    code: "OPERATIONAL_EVENT_REJECTED",
    issue_count: 1,
    issue_codes: ["UNKNOWN_VALIDATION_ERROR"],
  };
}

export function parsePrivacySafeOperationalEvent(value: unknown): OperationalEvent {
  assertNoForbiddenOperationalFields(value);
  return operationalEventSchema.parse(value);
}
