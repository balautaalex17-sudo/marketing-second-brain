import { z } from "zod";

import { sha256PostgresJsonb } from "@/lib/decision-context/v0/canonical";

import { CanaryControlError } from "./approval";
import type { PaidAdsCanaryPackage } from "./contracts";

export const canaryStopReasonValues = Object.freeze([
  "SPEND_CEILING_REACHED",
  "MEASUREMENT_UNHEALTHY",
  "PROVIDER_DATA_STALE",
  "TRACKING_DEFINITION_CHANGED",
  "APPROVAL_INVALID",
  "PROVIDER_IDENTITY_DRIFT",
  "CAMPAIGN_PAYLOAD_DRIFT",
  "SCHEDULE_EXPIRED",
  "GUARDRAIL_HARM",
  "MANUAL_KILL_SWITCH",
] as const);

export type CanaryStopReason = (typeof canaryStopReasonValues)[number];

const canaryMeasurementHealthShape = {
  schema_version: z.literal("paid-ads-canary-measurement-health.v0.1"),
  tenant_id: z.uuid(),
  business_id: z.uuid(),
  canary_id: z.uuid(),
  run_id: z.uuid(),
  measurement_snapshot_id: z.uuid(),
  measurement_snapshot_hash: z.string().regex(/^[a-f0-9]{64}$/u),
  quality_assessment_ids: z.array(z.uuid()).min(1).max(20),
  observed_at: z.iso.datetime(),
  measurement_healthy: z.boolean(),
  tracking_definition_unchanged: z.boolean(),
  guardrail_healthy: z.boolean(),
  evidence_source: z.literal("FIRST_PARTY_MEASUREMENT"),
  simulated: z.literal(false),
  attribution_is_incrementality: z.literal(false),
} as const;

export const canaryMeasurementHealthInputSchema = z.strictObject(canaryMeasurementHealthShape);
export const canaryMeasurementHealthSchema = z.strictObject({
  ...canaryMeasurementHealthShape,
  assessment_hash: z.string().regex(/^[a-f0-9]{64}$/u),
});

export type CanaryMeasurementHealthInput = z.infer<typeof canaryMeasurementHealthInputSchema>;
export type CanaryMeasurementHealth = z.infer<typeof canaryMeasurementHealthSchema>;

export function createCanaryMeasurementHealth(
  input: CanaryMeasurementHealthInput,
): CanaryMeasurementHealth {
  const body = canaryMeasurementHealthInputSchema.parse(input);
  return Object.freeze({ ...body, assessment_hash: sha256PostgresJsonb(body) });
}

export function verifyCanaryMeasurementHealth(value: unknown): value is CanaryMeasurementHealth {
  const parsed = canaryMeasurementHealthSchema.safeParse(value);
  if (!parsed.success) return false;
  const { assessment_hash: assessmentHash, ...body } = parsed.data;
  return assessmentHash === sha256PostgresJsonb(body);
}

export interface CanaryTelemetryEvent {
  readonly event_id: string;
  readonly occurred_at: string;
  readonly tenant_id: string;
  readonly business_id: string;
  readonly canary_id: string;
  readonly experiment_id: string;
  readonly event_type:
    | "CAMPAIGN_CREATED"
    | "AD_SET_CREATED"
    | "AD_CREATED"
    | "SPEND_OBSERVED"
    | "MEASUREMENT_SNAPSHOT_OBSERVED"
    | "PROVIDER_HEALTH_OBSERVED"
    | "SAFETY_STOP_REQUESTED"
    | "CAMPAIGN_PAUSED"
    | "EXECUTION_FAILED"
    | "APPROVAL_REVOKED";
  readonly provider: "META";
  readonly provider_account_id: string;
  readonly package_hash: string;
  readonly approval_id?: string;
  readonly execution_id?: string;
  readonly provider_resource_id?: string;
  readonly spend_minor?: string;
  readonly payload_hash?: string;
  readonly details?: Readonly<Record<string, string | number | boolean | null>>;
}

export interface CanaryTelemetrySink {
  append(event: CanaryTelemetryEvent): Promise<void>;
  list(canaryId: string): Promise<readonly CanaryTelemetryEvent[]>;
}

const forbiddenCredentialKeys =
  /(?:token|secret|password|private[_-]?key|access[_-]?key|credential)/iu;

function assertTelemetrySafe(event: CanaryTelemetryEvent): void {
  const details = event.details ?? {};
  if (forbiddenCredentialKeys.test(JSON.stringify(Object.keys(details)))) {
    throw new CanaryControlError(
      "STALE_DECISION_CONTEXT",
      "Telemetry cannot contain credential-like fields.",
    );
  }
  for (const value of Object.values(details)) {
    if (typeof value === "string" && value.length > 2_000) {
      throw new CanaryControlError("STALE_DECISION_CONTEXT", "Telemetry detail is too large.");
    }
  }
  if (!event.event_id || !event.canary_id || !event.package_hash || !event.provider_account_id) {
    throw new CanaryControlError(
      "STALE_DECISION_CONTEXT",
      "Telemetry is missing immutable lineage.",
    );
  }
}

/** Test sink; production supplies a database-backed implementation of the same interface. */
export class InMemoryCanaryTelemetryStore implements CanaryTelemetrySink {
  private readonly events = new Map<string, CanaryTelemetryEvent>();

  async append(event: CanaryTelemetryEvent): Promise<void> {
    assertTelemetrySafe(event);
    const existing = this.events.get(event.event_id);
    if (existing) {
      if (sha256PostgresJsonb(existing) !== sha256PostgresJsonb(event)) {
        throw new CanaryControlError(
          "STALE_DECISION_CONTEXT",
          "Telemetry event ID was reused with new data.",
        );
      }
      return;
    }
    this.events.set(event.event_id, Object.freeze(structuredClone(event)));
  }

  async list(canaryId: string): Promise<readonly CanaryTelemetryEvent[]> {
    return Object.freeze(
      [...this.events.values()]
        .filter((event) => event.canary_id === canaryId)
        .sort((left, right) => left.occurred_at.localeCompare(right.occurred_at)),
    );
  }
}

export interface CanaryHealthSnapshot {
  readonly now: string;
  readonly spend_minor: string;
  readonly measurement_healthy: boolean;
  readonly provider_data_fresh: boolean;
  readonly tracking_definition_unchanged: boolean;
  readonly approval_valid: boolean;
  readonly provider_identity_matches: boolean;
  /** Hash of the exact campaign payload returned by the provider. */
  readonly campaign_payload_hash: string;
  readonly manual_kill_switch: boolean;
  readonly guardrail_healthy: boolean;
}

function parseSpend(value: string): bigint {
  if (!/^[0-9]+$/u.test(value)) {
    throw new CanaryControlError("STALE_DECISION_CONTEXT", "Provider spend is not canonical.");
  }
  try {
    return BigInt(value);
  } catch {
    throw new CanaryControlError("STALE_DECISION_CONTEXT", "Provider spend cannot be parsed.");
  }
}

export function evaluateCanaryStopConditions(
  packageValue: PaidAdsCanaryPackage,
  snapshot: CanaryHealthSnapshot,
): readonly CanaryStopReason[] {
  const reasons: CanaryStopReason[] = [];
  if (
    packageValue.stop_policy.budget_cap &&
    parseSpend(snapshot.spend_minor) >= BigInt(packageValue.budget.hard_stop_minor)
  ) {
    reasons.push("SPEND_CEILING_REACHED");
  }
  if (packageValue.stop_policy.tracking_failure && !snapshot.measurement_healthy) {
    reasons.push("MEASUREMENT_UNHEALTHY");
  }
  if (packageValue.stop_policy.tracking_failure && !snapshot.provider_data_fresh) {
    reasons.push("PROVIDER_DATA_STALE");
  }
  if (packageValue.stop_policy.tracking_failure && !snapshot.tracking_definition_unchanged) {
    reasons.push("TRACKING_DEFINITION_CHANGED");
  }
  if (packageValue.stop_policy.approval_revoked_or_expired && !snapshot.approval_valid) {
    reasons.push("APPROVAL_INVALID");
  }
  if (packageValue.stop_policy.provider_identity_drift && !snapshot.provider_identity_matches) {
    reasons.push("PROVIDER_IDENTITY_DRIFT");
  }
  if (
    packageValue.stop_policy.provider_identity_drift &&
    snapshot.campaign_payload_hash !== sha256PostgresJsonb(packageValue.campaign)
  ) {
    reasons.push("CAMPAIGN_PAYLOAD_DRIFT");
  }
  if (
    packageValue.stop_policy.schedule_expired &&
    Date.parse(snapshot.now) >= Date.parse(packageValue.schedule.ends_at)
  ) {
    reasons.push("SCHEDULE_EXPIRED");
  }
  if (packageValue.stop_policy.guardrail_harm && !snapshot.guardrail_healthy) {
    reasons.push("GUARDRAIL_HARM");
  }
  if (packageValue.stop_policy.manual_kill_switch && snapshot.manual_kill_switch) {
    reasons.push("MANUAL_KILL_SWITCH");
  }
  return Object.freeze(reasons);
}

export function shouldPauseCanary(
  packageValue: PaidAdsCanaryPackage,
  snapshot: CanaryHealthSnapshot,
): boolean {
  return evaluateCanaryStopConditions(packageValue, snapshot).length > 0;
}

export function safetyStopEvent(
  packageValue: PaidAdsCanaryPackage,
  snapshot: CanaryHealthSnapshot,
  reasons: readonly CanaryStopReason[],
): CanaryTelemetryEvent {
  return Object.freeze({
    event_id: `safety-stop-${packageValue.canary_id}-${sha256PostgresJsonb(reasons).slice(0, 12)}`,
    occurred_at: snapshot.now,
    tenant_id: packageValue.tenant_id,
    business_id: packageValue.business_id,
    canary_id: packageValue.canary_id,
    experiment_id: packageValue.ledger_experiment_id,
    event_type: "SAFETY_STOP_REQUESTED",
    provider: "META",
    provider_account_id: packageValue.provider_scope.ad_account_id,
    package_hash: packageValue.package_hash,
    details: { reasons: reasons.join(",") },
  });
}
