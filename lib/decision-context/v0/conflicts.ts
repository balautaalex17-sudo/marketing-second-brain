import {
  type DecisionEvidenceConflict,
  type EvidenceRecord,
  type LoadedMeasurementSnapshot,
  type MeasurementMetricEvidence,
} from "./contract";
import { canonicalJson, sha256Canonical, stableUnique } from "./canonical";

function recordId(record: EvidenceRecord): string {
  return String(
    record.record_id ?? record.conflict_id ?? record.relationship_id ?? record.id ?? "",
  );
}

function normalizedKey(record: EvidenceRecord): string {
  return String(record.metric_key ?? record.key ?? record.claim_key ?? "")
    .trim()
    .toUpperCase();
}

function conflict(
  type: DecisionEvidenceConflict["type"],
  recordIds: readonly string[],
  summary: string,
): DecisionEvidenceConflict {
  const ids = stableUnique(recordIds.filter(Boolean));
  return {
    conflict_id: `DEC-CONFLICT-${sha256Canonical({ type, ids, summary }).slice(0, 20)}`,
    type,
    record_ids: ids,
    summary,
    governing_precedence: "VERIFIED_FIRST_PARTY_BUSINESS_EVIDENCE",
  };
}

function metricComparableValue(metric: MeasurementMetricEvidence): unknown {
  const value = metric.observed_value;
  if (value && typeof value === "object") {
    const row = value as Readonly<Record<string, unknown>>;
    if (row.amount_minor !== undefined) return row.amount_minor;
    if (row.count !== undefined) return row.count;
  }
  return value;
}

function factComparableValue(fact: EvidenceRecord, metric: MeasurementMetricEvidence): unknown {
  const value = fact.value;
  if (value && typeof value === "object") {
    const row = value as Readonly<Record<string, unknown>>;
    if (
      metric.observed_value &&
      typeof metric.observed_value === "object" &&
      (metric.observed_value as Readonly<Record<string, unknown>>).amount_minor !== undefined
    ) {
      return row.amount_minor ?? row.value ?? value;
    }
    if (
      metric.observed_value &&
      typeof metric.observed_value === "object" &&
      (metric.observed_value as Readonly<Record<string, unknown>>).count !== undefined
    ) {
      return row.count ?? row.value ?? value;
    }
  }
  return value;
}

function valuesDiffer(left: unknown, right: unknown): boolean {
  if (left === undefined || left === null || right === undefined || right === null) return false;
  return canonicalJson(left) !== canonicalJson(right);
}

export function surfaceDecisionEvidenceConflicts(input: {
  readonly productFacts: readonly EvidenceRecord[];
  readonly productConflicts: readonly EvidenceRecord[];
  readonly professionalPriors: readonly EvidenceRecord[];
  readonly measurement: LoadedMeasurementSnapshot | null;
}): readonly DecisionEvidenceConflict[] {
  const result: DecisionEvidenceConflict[] = [];

  for (const existing of input.productConflicts) {
    const envelopeIds = new Set(
      [existing.record_id, existing.conflict_id, existing.id]
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean),
    );
    const sideIds = stableUnique(
      (Array.isArray(existing.record_ids) ? existing.record_ids : [])
        .filter((value): value is string => typeof value === "string")
        .map((value) => value.trim())
        .filter((value) => value.length > 0 && !envelopeIds.has(value)),
    );
    if (sideIds.length < 2) continue;
    result.push(
      conflict(
        "BUSINESS_EVIDENCE_CONFLICT",
        sideIds,
        String(existing.summary ?? existing.value ?? "Private business evidence conflicts."),
      ),
    );
  }

  if (input.measurement) {
    for (const watermark of input.measurement.source_watermarks) {
      if (watermark.source_health === "BROKEN") {
        result.push(
          conflict(
            "MEASUREMENT_SOURCE_CONFLICT",
            [watermark.id],
            `Measurement source ${watermark.source_identity} reports broken tracking health.`,
          ),
        );
      }
    }
    for (const issue of input.measurement.quality_assessment.issues) {
      const code = String(issue.code ?? "").toUpperCase();
      const issueRecordIds = Array.isArray(issue.recordIds ?? issue.record_ids)
        ? ((issue.recordIds ?? issue.record_ids) as unknown[]).filter(
            (value): value is string => typeof value === "string",
          )
        : [];
      if (
        code.includes("DEFINITION") &&
        (code.includes("CHANGED") ||
          code.includes("DRIFT") ||
          code.includes("CONFLICT") ||
          code.includes("INCOMPATIBLE"))
      ) {
        result.push(
          conflict(
            "DEFINITION_CONFLICT",
            issueRecordIds,
            `Measurement definition conflict: ${code}.`,
          ),
        );
      } else if (
        code.includes("SOURCE") ||
        code.includes("TRACKING") ||
        code.includes("DUPLICATE") ||
        code.includes("CURRENCY_CONFLICT")
      ) {
        result.push(
          conflict(
            "MEASUREMENT_SOURCE_CONFLICT",
            issueRecordIds,
            `Measurement source conflict: ${code}.`,
          ),
        );
      }
    }

    const factsByKey = new Map(
      input.productFacts
        .filter((fact) => normalizedKey(fact))
        .map((fact) => [normalizedKey(fact), fact]),
    );
    for (const metric of input.measurement.metrics) {
      const fact = factsByKey.get(metric.metric_key.trim().toUpperCase());
      if (fact && valuesDiffer(factComparableValue(fact, metric), metricComparableValue(metric))) {
        result.push(
          conflict(
            "PRODUCT_MEASUREMENT_CONFLICT",
            [recordId(fact), metric.metric_definition_id, ...metric.observation_record_ids],
            `Product fact and measured ${metric.metric_key} describe the same explicit key but disagree.`,
          ),
        );
      }
    }
  }

  const factsByKey = new Map(
    input.productFacts
      .filter((fact) => normalizedKey(fact))
      .map((fact) => [normalizedKey(fact), fact]),
  );
  for (const prior of input.professionalPriors) {
    const fact = factsByKey.get(normalizedKey(prior));
    if (fact && valuesDiffer(fact.value, prior.value)) {
      result.push(
        conflict(
          "PROFESSIONAL_PRIOR_CONFLICT",
          [recordId(fact), recordId(prior)],
          `Professional prior ${normalizedKey(prior)} conflicts with private business evidence and cannot overwrite it.`,
        ),
      );
    }
  }

  const byId = new Map(result.map((entry) => [entry.conflict_id, entry]));
  return [...byId.values()].sort((left, right) =>
    left.conflict_id.localeCompare(right.conflict_id),
  );
}
