import { createHmac } from "node:crypto";

import {
  operationalLifecycleSchema,
  operationalReferencesSchema,
  type OperationalEvent,
  type OperationalSignal,
  type OperationalStage,
} from "./contracts";
import { createOperationalScopeAlias, type OperationalEmitter } from "./transport";

const stableOperationalCode = /^[A-Z][A-Z0-9_]{0,79}$/;

export interface OperationalReportScope {
  readonly tenantId: string;
  readonly businessId: string;
}

export interface OperationalReportInput {
  /** Raw only inside this adapter. It is HMACed before the emitter sees it. */
  readonly correlationReference: string;
  readonly stage: OperationalStage;
  readonly attempt?: number;
  readonly scope?: OperationalReportScope;
  readonly versionRefs?: readonly string[];
  readonly artifactHashes?: readonly string[];
  /** Raw quality IDs are HMACed and never copied into the event. */
  readonly qualityReferenceIds?: readonly string[];
  readonly signal: OperationalSignal;
}

export interface OperationalReporter {
  report(input: OperationalReportInput): Promise<OperationalEvent | null>;
}

export interface CreateOperationalReporterOptions {
  readonly emitter: OperationalEmitter;
  /** Server-only HMAC material used for correlation, scope, and quality aliases. */
  readonly aliasKey: string;
}

function hmacHex(key: string, namespace: string, value: string): string {
  return createHmac("sha256", key).update(`${namespace}\u0000${value}`).digest("hex");
}

function correlationAlias(key: string, reference: string): string {
  return `obs_corr_${hmacHex(key, "correlation", reference).slice(0, 32)}`;
}

function stableUnique(values: readonly string[]): readonly string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

function eventReferences(
  key: string,
  input: Pick<OperationalReportInput, "versionRefs" | "artifactHashes" | "qualityReferenceIds">,
) {
  const references = operationalReferencesSchema.parse({
    version_refs: stableUnique(input.versionRefs ?? []),
    artifact_hashes: stableUnique(input.artifactHashes ?? []),
    quality_ref_hashes: stableUnique(
      (input.qualityReferenceIds ?? []).map((reference) =>
        hmacHex(key, "quality-reference", reference),
      ),
    ),
  });
  return references.version_refs.length > 0 ||
    references.artifact_hashes.length > 0 ||
    references.quality_ref_hashes.length > 0
    ? references
    : undefined;
}

export const noOpOperationalReporter: OperationalReporter = Object.freeze({
  async report() {
    return null;
  },
});

/** Prevents an injected reporter implementation from changing feature behavior. */
export function asBestEffortOperationalReporter(
  reporter: OperationalReporter | undefined,
): OperationalReporter {
  const target = reporter ?? noOpOperationalReporter;
  if (target === noOpOperationalReporter) return target;
  return Object.freeze({
    async report(input: OperationalReportInput): Promise<OperationalEvent | null> {
      try {
        return await target.report(input);
      } catch {
        return null;
      }
    },
  });
}

/** Also contains projection construction so invalid telemetry cannot fail the feature call. */
export async function reportOperationally(
  reporter: OperationalReporter,
  createInput: () => OperationalReportInput,
): Promise<OperationalEvent | null> {
  try {
    return await reporter.report(createInput());
  } catch {
    return null;
  }
}

/**
 * Converts raw in-process operation references into privacy-safe aliases before
 * the strict emitter boundary. Reporting is best-effort and cannot change the
 * feature operation's result when a transport or schema integration is down.
 */
export function createOperationalReporter(
  options: CreateOperationalReporterOptions,
): OperationalReporter {
  if (options.aliasKey.length < 32) {
    throw new Error("Operational reporting requires at least 32 characters of alias key material.");
  }

  return Object.freeze({
    async report(input: OperationalReportInput): Promise<OperationalEvent | null> {
      try {
        const lifecycle = operationalLifecycleSchema.parse({
          stage: input.stage,
          attempt: input.attempt ?? 1,
        });
        const references = eventReferences(options.aliasKey, input);
        return await options.emitter.emit(input.signal, {
          correlationAlias: correlationAlias(options.aliasKey, input.correlationReference),
          ...(input.scope
            ? {
                scopeAlias: createOperationalScopeAlias({
                  key: options.aliasKey,
                  tenantId: input.scope.tenantId,
                  businessId: input.scope.businessId,
                }),
              }
            : {}),
          lifecycle,
          ...(references ? { references } : {}),
        });
      } catch {
        return null;
      }
    },
  });
}

/** Accepts only a pre-existing stable code. It never derives a code from error text. */
export function operationalErrorCode(error: unknown, fallback: string): string {
  const candidate =
    error && typeof error === "object" && "code" in error
      ? (error as Readonly<{ code?: unknown }>).code
      : undefined;
  return typeof candidate === "string" && stableOperationalCode.test(candidate)
    ? candidate
    : fallback;
}

export function isOperationalAccessDenied(error: unknown): boolean {
  const candidate =
    error && typeof error === "object" && "code" in error
      ? String((error as Readonly<{ code?: unknown }>).code ?? "")
      : "";
  return ["ACCESS_DENIED", "AUTHORIZATION_DENIED", "42501", "PGRST301"].includes(candidate);
}

export function boundedOperationalDuration(startedAtMs: number, endedAtMs = Date.now()): number {
  if (!Number.isFinite(startedAtMs) || !Number.isFinite(endedAtMs)) return 0;
  return Math.min(2_592_000_000, Math.max(0, Math.round(endedAtMs - startedAtMs)));
}

export function sumDeletedRecordCounts(counts: Readonly<Record<string, number>>): number {
  return Math.min(
    1_000_000_000,
    Object.values(counts).reduce(
      (total, count) => total + (Number.isInteger(count) && count > 0 ? count : 0),
      0,
    ),
  );
}
