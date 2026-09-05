import {
  affectedUseValues,
  type AffectedUse,
  type MeasurementBundle,
  type MetricKind,
  type SourceWatermark,
} from "./contracts";

export type QualityIssueSeverity = "ERROR" | "WARNING";
export type UseEligibilityStatus = "ELIGIBLE" | "REVIEW_REQUIRED" | "BLOCKED";

export interface QualityIssue {
  readonly code: string;
  readonly severity: QualityIssueSeverity;
  readonly message: string;
  readonly affectedUses: readonly AffectedUse[];
  readonly recordIds: readonly string[];
}

export interface UseEligibility {
  readonly use: AffectedUse;
  readonly status: UseEligibilityStatus;
  readonly reasonCodes: readonly string[];
}

export interface QualityAssessment {
  readonly policyVersion: string;
  readonly evaluatedAt: string;
  readonly tenantId: string;
  readonly businessId: string;
  readonly status: "PASS" | "PARTIAL" | "FAIL";
  readonly comparability: "COMPARABLE" | "PARTIAL" | "NOT_COMPARABLE";
  readonly issues: readonly QualityIssue[];
  readonly useEligibility: readonly UseEligibility[];
}

export interface QualityAssessmentOptions {
  readonly policyVersion: string;
  readonly evaluatedAt: string;
  readonly previousWatermarks?: readonly SourceWatermark[];
}

const allUses = [...affectedUseValues];
const identityUses: readonly AffectedUse[] = [
  "FUNNEL_ANALYSIS",
  "RETENTION_ANALYSIS",
  "ATTRIBUTION_REPORTING",
  "EXPERIMENT_ANALYSIS",
  "GROWTH_DIAGNOSIS",
];
const financialUses: readonly AffectedUse[] = [
  "REVENUE_ANALYSIS",
  "CONTRIBUTION_MARGIN_ANALYSIS",
  "EXPERIMENT_ANALYSIS",
  "GROWTH_DIAGNOSIS",
];
const temporalUses: readonly AffectedUse[] = [
  "FUNNEL_ANALYSIS",
  "RETENTION_ANALYSIS",
  "REVENUE_ANALYSIS",
  "CONTRIBUTION_MARGIN_ANALYSIS",
  "ATTRIBUTION_REPORTING",
  "EXPERIMENT_ANALYSIS",
  "GROWTH_DIAGNOSIS",
];

function affectedUsesForMetric(kind: string): readonly AffectedUse[] {
  if (kind === "ACTIVATION" || kind === "QUALIFIED_LEAD" || kind === "PURCHASE") {
    return ["FUNNEL_ANALYSIS", "EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"];
  }
  if (kind === "RETENTION" || kind === "LTV") return identityUses;
  if (kind === "REVENUE" || kind === "COST") return financialUses;
  if (kind === "CONTRIBUTION_MARGIN" || kind === "CAC") {
    return ["CONTRIBUTION_MARGIN_ANALYSIS", "EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"];
  }
  return allUses;
}

function sortedUnique(values: readonly string[]): readonly string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

function pushIssue(issues: QualityIssue[], issue: QualityIssue): void {
  const normalized = {
    ...issue,
    affectedUses: [...new Set(issue.affectedUses)].sort(),
    recordIds: sortedUnique(issue.recordIds),
  };
  const key = `${normalized.code}|${normalized.message}|${normalized.recordIds.join(",")}`;
  const exists = issues.some(
    (candidate) =>
      `${candidate.code}|${candidate.message}|${candidate.recordIds.join(",")}` === key,
  );
  if (!exists) issues.push(normalized);
}

function inspectOwnership(bundle: MeasurementBundle, issues: QualityIssue[]): void {
  const ownedRecords = [
    ...bundle.events.map((record) => ({ id: record.recordId, record })),
    ...bundle.financialEntries.map((record) => ({ id: record.recordId, record })),
    ...bundle.metricDefinitions.map((record) => ({ id: record.definitionId, record })),
    ...bundle.identityResolutions.map((record) => ({ id: record.resolutionId, record })),
    ...bundle.attributionClaims.map((record) => ({ id: record.claimId, record })),
  ];
  for (const { id, record } of ownedRecords) {
    if (record.tenantId !== bundle.tenantId || record.businessId !== bundle.businessId) {
      pushIssue(issues, {
        code: "OWNERSHIP_MISMATCH",
        severity: "ERROR",
        message: "A record crosses the bundle tenant or business boundary.",
        affectedUses: allUses,
        recordIds: [id],
      });
    }
  }
}

function inspectCanonicalRecords(bundle: MeasurementBundle, issues: QualityIssue[]): void {
  const records = [...bundle.events, ...bundle.financialEntries];
  const recordIds = new Map<string, string[]>();
  const idempotencyGroups = new Map<string, typeof records>();
  const providerIdGroups = new Map<string, typeof records>();

  for (const record of records) {
    recordIds.set(record.recordId, [...(recordIds.get(record.recordId) ?? []), record.recordId]);

    if (Date.parse(record.receivedAt) < Date.parse(record.occurredAt)) {
      pushIssue(issues, {
        code: "RECEIVED_BEFORE_OCCURRED",
        severity: "ERROR",
        message: "receivedAt cannot precede occurredAt without a reviewed clock correction.",
        affectedUses: temporalUses,
        recordIds: [record.recordId],
      });
    }
    if (record.duplicateStatus === "UNASSESSED" || record.duplicateStatus === "CONFLICT") {
      pushIssue(issues, {
        code: "DUPLICATE_STATUS_UNRELIABLE",
        severity: "ERROR",
        message: "Canonical records require a resolved duplicate decision.",
        affectedUses: allUses,
        recordIds: [record.recordId],
      });
    }

    const idempotencyKey = `${record.source.sourceIdentity}|${record.idempotencyKey}`;
    idempotencyGroups.set(idempotencyKey, [
      ...(idempotencyGroups.get(idempotencyKey) ?? []),
      record,
    ]);
    const providerKey = `${record.source.provider}|${record.source.sourceIdentity}|${record.source.sourceRecordId}`;
    providerIdGroups.set(providerKey, [...(providerIdGroups.get(providerKey) ?? []), record]);
  }

  for (const ids of recordIds.values()) {
    if (ids.length > 1) {
      pushIssue(issues, {
        code: "DUPLICATE_CANONICAL_ID",
        severity: "ERROR",
        message: "Canonical record IDs must be unique.",
        affectedUses: allUses,
        recordIds: ids,
      });
    }
  }

  for (const group of [...idempotencyGroups.values(), ...providerIdGroups.values()]) {
    const accepted = group.filter((record) => record.duplicateStatus !== "DUPLICATE");
    if (accepted.length > 1) {
      pushIssue(issues, {
        code: "UNRESOLVED_DUPLICATE",
        severity: "ERROR",
        message: "More than one canonical record claims the same source or idempotency identity.",
        affectedUses: allUses,
        recordIds: accepted.map((record) => record.recordId),
      });
    }
  }

  const recordById = new Map(records.map((record) => [record.recordId, record]));
  for (const record of records) {
    const targetId = record.lineage.targetRecordId;
    if (!targetId) continue;
    if (targetId === record.recordId || !recordById.has(targetId)) {
      pushIssue(issues, {
        code: "INVALID_CORRECTION_LINEAGE",
        severity: "ERROR",
        message: "Correction lineage must reference another canonical record in the bundle.",
        affectedUses: allUses,
        recordIds: [record.recordId, targetId],
      });
    }
  }

  for (const record of records) {
    const visited = new Set<string>();
    let current = record;
    while (current.lineage.targetRecordId) {
      if (visited.has(current.recordId)) {
        pushIssue(issues, {
          code: "CORRECTION_CYCLE",
          severity: "ERROR",
          message: "Correction and supersession lineage cannot contain a cycle.",
          affectedUses: allUses,
          recordIds: [...visited, current.recordId],
        });
        break;
      }
      visited.add(current.recordId);
      const next = recordById.get(current.lineage.targetRecordId);
      if (!next) break;
      current = next;
    }
  }

  for (const event of bundle.events) {
    if (event.eventName.toUpperCase().includes("CONTRIBUTION_MARGIN")) {
      pushIssue(issues, {
        code: "MARGIN_STORED_AS_EVENT",
        severity: "ERROR",
        message:
          "Contribution margin must be derived from financial components, not stored as an event.",
        affectedUses: ["CONTRIBUTION_MARGIN_ANALYSIS", "EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"],
        recordIds: [event.recordId],
      });
    }
  }
}

function inspectDefinitions(bundle: MeasurementBundle, issues: QualityIssue[]): void {
  for (const definition of bundle.metricDefinitions) {
    if (definition.status !== "APPROVED") {
      pushIssue(issues, {
        code: "METRIC_DEFINITION_NOT_APPROVED",
        severity: "ERROR",
        message: `${definition.metricKey} is not approved for downstream use.`,
        affectedUses: affectedUsesForMetric(definition.kind),
        recordIds: [definition.definitionId],
      });
    }
  }

  const approvedKinds = new Set(
    bundle.metricDefinitions
      .filter((definition) => definition.status === "APPROVED")
      .map((definition) => definition.kind),
  );
  const definitionKeys = new Map<string, string[]>();
  for (const definition of bundle.metricDefinitions) {
    const key = `${definition.definitionId}|${definition.version}`;
    definitionKeys.set(key, [...(definitionKeys.get(key) ?? []), definition.definitionId]);
  }
  for (const definitionIds of definitionKeys.values()) {
    if (definitionIds.length > 1) {
      pushIssue(issues, {
        code: "METRIC_DEFINITION_VERSION_CONFLICT",
        severity: "ERROR",
        message: "One metric definition version resolves to more than one record.",
        affectedUses: allUses,
        recordIds: definitionIds,
      });
    }
  }

  const requiredDefinitions: readonly [MetricKind, AffectedUse[]][] = [
    ["ACTIVATION", ["FUNNEL_ANALYSIS", "EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"]],
    ["RETENTION", ["RETENTION_ANALYSIS", "EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"]],
    ["CONTRIBUTION_MARGIN", ["CONTRIBUTION_MARGIN_ANALYSIS", "GROWTH_DIAGNOSIS"]],
  ];
  for (const [kind, uses] of requiredDefinitions) {
    if (!approvedKinds.has(kind)) {
      pushIssue(issues, {
        code: "METRIC_DEFINITION_MISSING",
        severity: "ERROR",
        message: `No approved ${kind} definition is present.`,
        affectedUses: uses,
        recordIds: [],
      });
    }
  }
}

function inspectIdentity(bundle: MeasurementBundle, issues: QualityIssue[]): void {
  for (const resolution of bundle.identityResolutions) {
    if (resolution.status === "CONFLICT" || resolution.status === "REJECTED") {
      pushIssue(issues, {
        code: "IDENTITY_RESOLUTION_CONFLICT",
        severity: "ERROR",
        message: "Conflicting or rejected identity resolution blocks identity-dependent analysis.",
        affectedUses: identityUses,
        recordIds: [resolution.resolutionId],
      });
    } else if (resolution.status === "UNRESOLVED") {
      pushIssue(issues, {
        code: "IDENTITY_UNRESOLVED",
        severity: "WARNING",
        message:
          "Unresolved identities must remain anonymous and cannot support person-level conclusions.",
        affectedUses: identityUses,
        recordIds: [resolution.resolutionId],
      });
    }
  }
}

function inspectFinancials(bundle: MeasurementBundle, issues: QualityIssue[]): void {
  for (const entry of bundle.financialEntries) {
    if (entry.currency !== bundle.reportingCurrency && !entry.exchangeRate) {
      pushIssue(issues, {
        code: "EXCHANGE_RATE_MISSING",
        severity: "ERROR",
        message: "A non-reporting currency requires versioned exchange-rate provenance.",
        affectedUses: financialUses,
        recordIds: [entry.recordId],
      });
    }
  }

  const marginDefinitions = bundle.metricDefinitions.filter(
    (definition) => definition.kind === "CONTRIBUTION_MARGIN" && definition.status === "APPROVED",
  );
  for (const definition of marginDefinitions) {
    const coverage = bundle.financialCoverage.find(
      (candidate) =>
        candidate.definitionId === definition.definitionId &&
        candidate.definitionVersion === definition.version,
    );
    if (!coverage || coverage.status !== "COMPLETE") {
      pushIssue(issues, {
        code: "FINANCIAL_COVERAGE_INCOMPLETE",
        severity: "ERROR",
        message: "Contribution margin is blocked until every included cost category is complete.",
        affectedUses: ["CONTRIBUTION_MARGIN_ANALYSIS", "EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"],
        recordIds: [definition.definitionId],
      });
    }
  }
}

function inspectAttribution(bundle: MeasurementBundle, issues: QualityIssue[]): void {
  const outcomeIds = new Set([
    ...bundle.events.map((record) => record.recordId),
    ...bundle.financialEntries.map((record) => record.recordId),
  ]);
  const activeKeys = new Map<string, string[]>();
  for (const claim of bundle.attributionClaims) {
    if (!outcomeIds.has(claim.outcomeRecordId)) {
      pushIssue(issues, {
        code: "ATTRIBUTION_OUTCOME_MISSING",
        severity: "ERROR",
        message: "Attribution claims must reference an independently observed outcome.",
        affectedUses: ["ATTRIBUTION_REPORTING", "EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"],
        recordIds: [claim.claimId, claim.outcomeRecordId],
      });
    }
    if (claim.status === "ACTIVE") {
      const key = `${claim.outcomeRecordId}|${claim.method}|${claim.modelVersion}|${claim.window.kind}|${claim.window.days}`;
      activeKeys.set(key, [...(activeKeys.get(key) ?? []), claim.claimId]);
    }
  }
  for (const claimIds of activeKeys.values()) {
    if (claimIds.length > 1) {
      pushIssue(issues, {
        code: "ATTRIBUTION_CLAIM_CONFLICT",
        severity: "ERROR",
        message: "Equivalent active attribution claims must be reconciled or superseded.",
        affectedUses: ["ATTRIBUTION_REPORTING", "EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"],
        recordIds: claimIds,
      });
    }
  }
}

function inspectWatermarks(
  bundle: MeasurementBundle,
  previousWatermarks: readonly SourceWatermark[],
  issues: QualityIssue[],
): void {
  const sourceKey = (provider: string, sourceIdentity: string) =>
    JSON.stringify([provider, sourceIdentity]);
  const currentGroups = new Map<string, SourceWatermark[]>();
  for (const watermark of bundle.sourceWatermarks) {
    const key = sourceKey(watermark.provider, watermark.sourceIdentity);
    currentGroups.set(key, [...(currentGroups.get(key) ?? []), watermark]);
  }
  for (const watermarks of currentGroups.values()) {
    if (watermarks.length > 1) {
      pushIssue(issues, {
        code: "SOURCE_WATERMARK_CONFLICT",
        severity: "ERROR",
        message: "A provider/source pair must have exactly one current watermark.",
        affectedUses: temporalUses,
        recordIds: [],
      });
    }
  }
  const currentBySource = new Map(
    [...currentGroups].map(([key, watermarks]) => [
      key,
      watermarks.length === 1 ? watermarks[0] : undefined,
    ]),
  );
  const sourceKeys = new Set(
    [...bundle.events, ...bundle.financialEntries].map((record) =>
      sourceKey(record.source.provider, record.source.sourceIdentity),
    ),
  );
  for (const key of sourceKeys) {
    const watermark = currentBySource.get(key);
    if (!watermark || watermark.status !== "COMPLETE") {
      pushIssue(issues, {
        code: "SOURCE_WATERMARK_INCOMPLETE",
        severity: "ERROR",
        message: "A complete source watermark is required for reproducible time-based analysis.",
        affectedUses: temporalUses,
        recordIds: [],
      });
    }
  }

  const previousBySource = new Map(
    previousWatermarks.map((watermark) => [
      sourceKey(watermark.provider, watermark.sourceIdentity),
      watermark,
    ]),
  );
  for (const record of [...bundle.events, ...bundle.financialEntries]) {
    const previous = previousBySource.get(
      sourceKey(record.source.provider, record.source.sourceIdentity),
    );
    if (
      previous &&
      Date.parse(record.occurredAt) <= Date.parse(previous.occurredThrough) &&
      Date.parse(record.receivedAt) > Date.parse(previous.capturedAt)
    ) {
      pushIssue(issues, {
        code: "LATE_RECORD_INCLUDED",
        severity: "WARNING",
        message: "A late record requires snapshot revision and explicit comparability status.",
        affectedUses: temporalUses,
        recordIds: [record.recordId],
      });
    }
  }
}

export function assessMeasurementQuality(
  bundle: MeasurementBundle,
  options: QualityAssessmentOptions,
): QualityAssessment {
  const issues: QualityIssue[] = [];
  inspectOwnership(bundle, issues);
  inspectCanonicalRecords(bundle, issues);
  inspectDefinitions(bundle, issues);
  inspectIdentity(bundle, issues);
  inspectFinancials(bundle, issues);
  inspectAttribution(bundle, issues);
  inspectWatermarks(bundle, options.previousWatermarks ?? [], issues);

  issues.sort((left, right) => {
    const codeDifference = left.code.localeCompare(right.code);
    if (codeDifference !== 0) return codeDifference;
    return left.recordIds.join(",").localeCompare(right.recordIds.join(","));
  });

  const useEligibility = affectedUseValues.map((use): UseEligibility => {
    const relevant = issues.filter((issue) => issue.affectedUses.includes(use));
    const status: UseEligibilityStatus = relevant.some((issue) => issue.severity === "ERROR")
      ? "BLOCKED"
      : relevant.length > 0
        ? "REVIEW_REQUIRED"
        : "ELIGIBLE";
    return { use, status, reasonCodes: sortedUnique(relevant.map((issue) => issue.code)) };
  });

  const hasErrors = issues.some((issue) => issue.severity === "ERROR");
  const hasWarnings = issues.some((issue) => issue.severity === "WARNING");
  return {
    policyVersion: options.policyVersion,
    evaluatedAt: options.evaluatedAt,
    tenantId: bundle.tenantId,
    businessId: bundle.businessId,
    status: hasErrors ? "FAIL" : hasWarnings ? "PARTIAL" : "PASS",
    comparability: hasErrors ? "NOT_COMPARABLE" : hasWarnings ? "PARTIAL" : "COMPARABLE",
    issues,
    useEligibility,
  };
}

export function isUseEligible(assessment: QualityAssessment, use: AffectedUse): boolean {
  return assessment.useEligibility.find((entry) => entry.use === use)?.status === "ELIGIBLE";
}
