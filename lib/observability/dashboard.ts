import type { OperationalEvent } from "./contracts";
import { parsePrivacySafeOperationalEvent } from "./privacy";
import {
  deriveOperationalSloCounters,
  evaluateOperationalSlos,
  type OperationalSloEvaluation,
  type OperationalSloId,
} from "./slo";

export const operationalDashboardVersion = "operational-dashboard.v1-candidate" as const;

export const operationalDashboardViewValues = [
  "INGESTION_FAILURES",
  "PROVIDER_HEALTH",
  "MEASUREMENT_BLOCKERS",
  "STALE_SNAPSHOTS",
  "CONTEXT_FAILURES",
  "DIAGNOSIS_STATUS",
  "EXPERIMENT_DRAFTS",
  "LEDGER_TRANSITION_FAILURES",
  "RLS_DENIALS",
  "ERASURE_FAILURES",
] as const;

export type OperationalDashboardViewId = (typeof operationalDashboardViewValues)[number];

export interface OperationalDashboardView {
  readonly id: OperationalDashboardViewId;
  readonly eventCount: number;
  readonly byStatus: Readonly<Record<string, number>>;
  readonly latestOccurredAt?: string;
  readonly eventIds: readonly string[];
}

export interface OperationalAlertCandidate {
  readonly status: "ALERT_READY";
  readonly sloId: OperationalSloId;
  readonly severity: "HIGH" | "MEDIUM";
  readonly notificationDispatched: false;
}

export interface OperationalDashboard {
  readonly version: typeof operationalDashboardVersion;
  readonly generatedAt: string;
  readonly views: readonly OperationalDashboardView[];
  readonly sloEvaluation: OperationalSloEvaluation;
  readonly alertCandidates: readonly OperationalAlertCandidate[];
  readonly productionDashboard: false;
  readonly notificationsEnabled: false;
}

function statusOf(event: OperationalEvent): string {
  return String(event.signal.status);
}

function selectView(
  id: OperationalDashboardViewId,
  events: readonly OperationalEvent[],
): readonly OperationalEvent[] {
  if (id === "INGESTION_FAILURES") {
    return events.filter(
      (event) =>
        (event.signal.event_kind === "WEBSITE_INGESTION" && event.signal.status === "FAILED") ||
        (event.signal.event_kind === "MEASUREMENT_IMPORT" && event.signal.status === "FAILED"),
    );
  }
  if (id === "PROVIDER_HEALTH") {
    return events.filter((event) => event.signal.event_kind === "CONNECTOR_HEALTH");
  }
  if (id === "MEASUREMENT_BLOCKERS") {
    return events.filter(
      (event) =>
        event.signal.event_kind === "QUALITY_BLOCKER" && event.signal.status !== "ELIGIBLE",
    );
  }
  if (id === "STALE_SNAPSHOTS") {
    return events.filter(
      (event) => event.signal.event_kind === "SNAPSHOT" && event.signal.status === "STALE",
    );
  }
  if (id === "CONTEXT_FAILURES") {
    return events.filter(
      (event) =>
        event.signal.event_kind === "CONTEXT_BUILD" &&
        (event.signal.status === "BLOCKED" || event.signal.status === "FAILED"),
    );
  }
  if (id === "DIAGNOSIS_STATUS") {
    return events.filter(
      (event) => event.signal.event_kind === "DIAGNOSTICIAN" && event.signal.status !== "STARTED",
    );
  }
  if (id === "EXPERIMENT_DRAFTS") {
    return events.filter((event) => event.signal.event_kind === "EXPERIMENT_DRAFT");
  }
  if (id === "LEDGER_TRANSITION_FAILURES") {
    return events.filter(
      (event) =>
        event.signal.event_kind === "LEDGER_TRANSITION" && event.signal.status === "REJECTED",
    );
  }
  if (id === "RLS_DENIALS") {
    return events.filter(
      (event) =>
        event.signal.event_kind === "TENANT_ACCESS_DENIAL" &&
        event.signal.boundary === "DATABASE_RLS",
    );
  }
  return events.filter(
    (event) =>
      event.signal.event_kind === "DATA_ERASURE" &&
      (event.signal.status === "DENIED" || event.signal.status === "FAILED"),
  );
}

function view(id: OperationalDashboardViewId, events: readonly OperationalEvent[]) {
  const selected = selectView(id, events);
  const byStatus: Record<string, number> = {};
  for (const event of selected) {
    const status = statusOf(event);
    byStatus[status] = (byStatus[status] ?? 0) + 1;
  }
  const occurred = selected.map((event) => event.occurred_at).sort();
  return Object.freeze({
    id,
    eventCount: selected.length,
    byStatus: Object.freeze(byStatus),
    ...(occurred.length > 0 ? { latestOccurredAt: occurred.at(-1) } : {}),
    eventIds: Object.freeze(selected.map((event) => event.event_id).sort()),
  });
}

export function buildOperationalDashboard(input: {
  readonly events: readonly OperationalEvent[];
  readonly generatedAt: string;
  readonly authorizationDecisionsObserved: number;
}): OperationalDashboard {
  if (!Number.isFinite(Date.parse(input.generatedAt))) {
    throw new Error("Operational dashboard generation time must be an ISO timestamp.");
  }
  const events = input.events.map(parsePrivacySafeOperationalEvent);
  const sloEvaluation = evaluateOperationalSlos(
    deriveOperationalSloCounters(events, {
      authorizationDecisionsObserved: input.authorizationDecisionsObserved,
    }),
  );
  const alerts = sloEvaluation.results
    .filter((result) => result.status === "BREACHED")
    .map((result): OperationalAlertCandidate =>
      Object.freeze({
        status: "ALERT_READY",
        sloId: result.id,
        severity:
          result.id === "CROSS_TENANT_DENIAL" || result.id === "SNAPSHOT_REPRODUCIBILITY_FAILURE"
            ? "HIGH"
            : "MEDIUM",
        notificationDispatched: false,
      }),
    );
  return Object.freeze({
    version: operationalDashboardVersion,
    generatedAt: input.generatedAt,
    views: Object.freeze(operationalDashboardViewValues.map((id) => view(id, events))),
    sloEvaluation,
    alertCandidates: Object.freeze(alerts),
    productionDashboard: false,
    notificationsEnabled: false,
  });
}
