import {
  requestedUseValues,
  type BlockingReason,
  type LoadedMeasurementSnapshot,
  type RequestedUse,
} from "./contract";
import { stableUnique } from "./canonical";

const trackingDependentUses: readonly RequestedUse[] = [
  "ACTIVATION_ANALYSIS",
  "ATTRIBUTION_REPORTING",
  "EXPERIMENT_ANALYSIS",
  "FUNNEL_ANALYSIS",
  "GROWTH_DIAGNOSIS",
  "PERIOD_COMPARISON",
  "RETENTION_ANALYSIS",
  "REVENUE_ANALYSIS",
];
const economicsUses: readonly RequestedUse[] = ["CONTRIBUTION_MARGIN_ANALYSIS", "UNIT_ECONOMICS"];
const costDependentUses: readonly RequestedUse[] = [
  ...economicsUses,
  "EXPERIMENT_ANALYSIS",
  "GROWTH_DIAGNOSIS",
];
const identityUses: readonly RequestedUse[] = ["LTV_ANALYSIS", "RETENTION_ANALYSIS"];
const consequentialDecisionUses: readonly RequestedUse[] = [
  "EXPERIMENT_ANALYSIS",
  "GROWTH_DIAGNOSIS",
];
const requestedUseSet = new Set<string>(requestedUseValues);

export interface UseEligibilityDecision {
  readonly allowed: readonly RequestedUse[];
  readonly blocked: readonly RequestedUse[];
  readonly reasons: readonly BlockingReason[];
}

function issueCode(issue: Readonly<Record<string, unknown>>): string {
  return String(issue.code ?? "MEASUREMENT_QUALITY_ISSUE")
    .trim()
    .toUpperCase();
}

function issueAffectedUses(issue: Readonly<Record<string, unknown>>): readonly RequestedUse[] {
  const raw = issue.affectedUses ?? issue.affected_uses;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (value): value is RequestedUse => typeof value === "string" && requestedUseSet.has(value),
  );
}

function persistedStatus(
  loaded: LoadedMeasurementSnapshot,
  use: RequestedUse,
): "ELIGIBLE" | "REVIEW_REQUIRED" | "BLOCKED" | "UNASSESSED" {
  const raw = loaded.quality_assessment.use_eligibility;
  const fallbackUse = use === "LTV_ANALYSIS" ? "UNIT_ECONOMICS" : use;
  const candidate = raw[use] ?? raw[fallbackUse];
  const status =
    typeof candidate === "string"
      ? candidate
      : candidate && typeof candidate === "object"
        ? (candidate as Readonly<Record<string, unknown>>).status
        : undefined;
  return ["ELIGIBLE", "REVIEW_REQUIRED", "BLOCKED"].includes(String(status).toUpperCase())
    ? (String(status).toUpperCase() as "ELIGIBLE" | "REVIEW_REQUIRED" | "BLOCKED")
    : "UNASSESSED";
}

function reasonKey(reason: BlockingReason): string {
  return `${reason.use}|${reason.code}|${reason.source}`;
}

function latestBy<T>(
  records: readonly T[],
  identity: (record: T) => string,
  ordering: (record: T) => string,
): readonly T[] {
  const latest = new Map<string, T>();
  for (const record of records) {
    const key = identity(record);
    const existing = latest.get(key);
    if (!existing || ordering(record).localeCompare(ordering(existing)) > 0) {
      latest.set(key, record);
    }
  }
  return [...latest.values()];
}

export function determineRequestedUseEligibility(
  requestedUses: readonly RequestedUse[],
  loaded: LoadedMeasurementSnapshot | null,
): UseEligibilityDecision {
  const requested = stableUnique(requestedUses) as readonly RequestedUse[];
  if (!loaded) {
    return {
      allowed: [],
      blocked: requested,
      reasons: requested.map((use) => ({
        use,
        code: "NEEDS_MEASUREMENT",
        source: "BRIDGE_POLICY" as const,
      })),
    };
  }

  const blocked = new Set<RequestedUse>();
  const reasons = new Map<string, BlockingReason>();
  const add = (use: RequestedUse, code: string, source: BlockingReason["source"]) => {
    if (!requested.includes(use)) return;
    blocked.add(use);
    const reason = { use, code, source } as const;
    reasons.set(reasonKey(reason), reason);
  };

  for (const use of requested) {
    const status = persistedStatus(loaded, use);
    if (status !== "ELIGIBLE") {
      add(
        use,
        status === "UNASSESSED" ? "USE_NOT_ASSESSED" : `MEASUREMENT_USE_${status}`,
        status === "UNASSESSED" ? "BRIDGE_POLICY" : "MEASUREMENT_M1",
      );
    }
  }

  // Per-use ELIGIBLE flags cannot override the assessment's overall quality
  // or comparability verdict for a consequential diagnosis/experiment.
  if (loaded.quality_assessment.status === "FAIL") {
    for (const use of consequentialDecisionUses) {
      add(use, "MEASUREMENT_QUALITY_FAIL", "MEASUREMENT_M1");
    }
  } else if (loaded.quality_assessment.status === "PARTIAL") {
    for (const use of consequentialDecisionUses) {
      add(use, "MEASUREMENT_QUALITY_PARTIAL", "MEASUREMENT_M1");
    }
  }
  if (loaded.quality_assessment.comparability !== "COMPARABLE") {
    for (const use of [...consequentialDecisionUses, "PERIOD_COMPARISON"] as const) {
      add(use, "MEASUREMENT_NOT_COMPARABLE", "MEASUREMENT_M1");
    }
  }

  for (const issue of loaded.quality_assessment.issues) {
    const code = issueCode(issue);
    const affectedUses = issueAffectedUses(issue);
    let hasKnownScope = affectedUses.length > 0;
    for (const use of affectedUses) add(use, code, "MEASUREMENT_M1");
    if (
      code.includes("DEFINITION") &&
      (code.includes("CHANGED") || code.includes("DRIFT") || code.includes("INCOMPATIBLE"))
    ) {
      add("PERIOD_COMPARISON", code, "BRIDGE_POLICY");
      hasKnownScope = true;
    }
    const definitionType = String(
      issue.definitionType ?? issue.definition_type ?? "",
    ).toUpperCase();
    if (
      (code === "WINDOW_INCOMPLETE" && definitionType === "RETENTION") ||
      (code.includes("COHORT") && code.includes("INCOMPLETE"))
    ) {
      add("RETENTION_ANALYSIS", code, "BRIDGE_POLICY");
      hasKnownScope = true;
    } else if (code === "WINDOW_INCOMPLETE" && affectedUses.length === 0) {
      add("REVENUE_ANALYSIS", code, "BRIDGE_POLICY");
      add("PERIOD_COMPARISON", code, "BRIDGE_POLICY");
      hasKnownScope = true;
    }
    if (code.includes("IDENTITY") && (code.includes("CONFLICT") || code.includes("UNRESOLVED"))) {
      for (const use of identityUses) add(use, code, "BRIDGE_POLICY");
      hasKnownScope = true;
    }
    if (
      (code.includes("TRACKING") || code.includes("SOURCE")) &&
      (code.includes("BROKEN") || code.includes("FAIL") || code.includes("UNHEALTHY"))
    ) {
      for (const use of trackingDependentUses) add(use, code, "BRIDGE_POLICY");
      hasKnownScope = true;
    }
    if (
      (code.includes("COST") || code.includes("FINANCIAL") || code.includes("COVERAGE")) &&
      (code.includes("INCOMPLETE") || code.includes("PARTIAL") || code.includes("UNAVAILABLE"))
    ) {
      for (const use of costDependentUses) add(use, code, "BRIDGE_POLICY");
      hasKnownScope = true;
    }
    if (code === "ATTRIBUTION_OUTCOME_MISSING") {
      add("ATTRIBUTION_REPORTING", code, "BRIDGE_POLICY");
      hasKnownScope = true;
    }
    if (!hasKnownScope && String(issue.severity ?? "").toUpperCase() === "ERROR") {
      for (const use of requested) add(use, `UNSCOPED_${code}`, "BRIDGE_POLICY");
    }
  }

  const currentWatermarks = latestBy(
    loaded.source_watermarks,
    (watermark) => `${watermark.source_provider}|${watermark.source_identity}`,
    (watermark) => `${watermark.captured_at}|${watermark.created_at}|${watermark.id}`,
  );
  if (
    currentWatermarks.some(
      (watermark) =>
        ["BROKEN", "DEGRADED"].includes(watermark.source_health) ||
        watermark.source_status === "STALE",
    )
  ) {
    for (const use of trackingDependentUses) add(use, "TRACKING_BROKEN", "BRIDGE_POLICY");
  }
  const currentCoverage = latestBy(
    loaded.financial_coverage.filter(
      (coverage) =>
        coverage.metric_definition_id !== null && coverage.metric_definition_version !== null,
    ),
    (coverage) => `${coverage.metric_definition_id}|${coverage.metric_definition_version}`,
    (coverage) => `${coverage.evaluated_at}|${coverage.created_at}|${coverage.id}`,
  );
  if (
    currentCoverage.some(
      (coverage) => coverage.status !== "COMPLETE" || coverage.missing_cost_categories.length > 0,
    )
  ) {
    for (const use of economicsUses) add(use, "COST_INCOMPLETE", "BRIDGE_POLICY");
  }
  if (loaded.attribution_claims.some((claim) => !claim.outcome_in_snapshot)) {
    add("ATTRIBUTION_REPORTING", "ATTRIBUTION_OUTCOME_NOT_PINNED", "BRIDGE_POLICY");
  }

  const blockedUses = [...blocked].sort((left, right) => left.localeCompare(right));
  return {
    allowed: requested.filter((use) => !blocked.has(use)),
    blocked: blockedUses,
    reasons: [...reasons.values()].sort((left, right) =>
      reasonKey(left).localeCompare(reasonKey(right)),
    ),
  };
}
