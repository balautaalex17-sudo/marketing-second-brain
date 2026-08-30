import { sha256Canonical } from "../../measurement/snapshot";

import {
  decisionEvidenceBundleV0Schema,
  growthDiagnosisV0Schema,
  prohibitedActionValues,
  stopConditionValues,
  type BottleneckType,
  type CausalStrength,
  type DecisionEvidenceBundleV0,
  type DiagnosticSignal,
  type EvidenceAuthority,
  type GrowthDiagnosisV0,
  type ProhibitedAction,
  type SourceQuality,
  type StopCondition,
} from "./contracts";
import {
  bottleneckExperimentMap,
  bottleneckNextStepMap,
  bottleneckPriority,
  definitionIssueCodes,
  economicsIssueCodes,
  hasSufficientSample,
  isCounterSignal,
  isWeakSignal,
  qualitativeBottlenecks,
  sampleRatio,
  signalBottleneckMap,
  signalSeverityScore,
  trackingIssueCodes,
} from "./rules";

export interface DiagnosticRuleTrace {
  readonly rule_id: string;
  readonly outcome: "FIRED" | "SKIPPED";
  readonly effect: string;
  readonly evidence_ids: readonly string[];
}

export interface DiagnosisWithTrace {
  readonly diagnosis: GrowthDiagnosisV0;
  readonly rule_trace: readonly DiagnosticRuleTrace[];
}

interface ScoredSignal {
  readonly signal: DiagnosticSignal;
  readonly bottleneck: BottleneckType;
  readonly score: number;
  readonly evidenceReliability: number;
}

type DiagnosisWithoutHash = Omit<GrowthDiagnosisV0, "diagnosis_hash">;
type DiagnosisBody = Omit<DiagnosisWithoutHash, "diagnosis_id" | "bundle_hash">;

const sourceQualityWeight: Readonly<Record<SourceQuality, number>> = {
  HIGH: 1,
  MEDIUM: 0.82,
  LOW: 0.5,
};

const authorityWeight: Readonly<Record<EvidenceAuthority, number>> = {
  VERIFIED_MEASUREMENT: 1,
  VERIFIED_BUSINESS_FACT: 0.96,
  CONTROLLED_EXPERIMENT: 0.96,
  CUSTOMER_RESEARCH: 0.86,
  PLATFORM_REPORT: 0.66,
  LOCAL_OBSERVATION: 0.72,
  PROFESSIONAL_PRIOR: 0.62,
  MODEL_INFERENCE: 0.38,
  HYPOTHESIS: 0.3,
};

const causalWeight: Readonly<Record<CausalStrength, number>> = {
  NONE: 0.65,
  CORRELATIONAL: 0.78,
  QUASI_EXPERIMENTAL: 0.92,
  RANDOMIZED: 1,
};

function sortedUnique(values: readonly string[]): string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right));
}

function uniqueInOrder<T>(values: readonly T[]): T[] {
  return values.filter((value, index) => values.indexOf(value) === index);
}

function sortByContractOrder<T extends string>(values: readonly T[], order: readonly T[]): T[] {
  const indexes = new Map(order.map((value, index) => [value, index]));
  return [...new Set(values)].sort(
    (left, right) => (indexes.get(left) ?? 999) - (indexes.get(right) ?? 999),
  );
}

function normalizeBundle(bundle: DecisionEvidenceBundleV0): DecisionEvidenceBundleV0 {
  const sortGate = <T extends { evidence_ids: string[] }>(gate: T): T => ({
    ...gate,
    evidence_ids: sortedUnique(gate.evidence_ids),
  });

  return {
    ...bundle,
    measurement: {
      ...bundle.measurement,
      issue_codes: sortedUnique(bundle.measurement.issue_codes),
      evidence_ids: sortedUnique(bundle.measurement.evidence_ids),
    },
    definitions: {
      activation: sortGate(bundle.definitions.activation),
      retention: sortGate(bundle.definitions.retention),
      contribution_margin: sortGate(bundle.definitions.contribution_margin),
    },
    retention_window: sortGate(bundle.retention_window),
    economics: sortGate(bundle.economics),
    customer_research: sortGate(bundle.customer_research),
    evidence: [...bundle.evidence].sort((left, right) =>
      left.evidence_id.localeCompare(right.evidence_id),
    ),
    signals: bundle.signals
      .map((signal) => ({ ...signal, evidence_ids: sortedUnique(signal.evidence_ids) }))
      .sort((left, right) => left.signal_id.localeCompare(right.signal_id)),
    business_evidence_conflicts: bundle.business_evidence_conflicts
      .map((conflict) => ({
        ...conflict,
        evidence_ids: sortedUnique(conflict.evidence_ids),
      }))
      .sort((left, right) => left.conflict_id.localeCompare(right.conflict_id)),
  };
}

function evidenceReliability(bundle: DecisionEvidenceBundleV0, signal: DiagnosticSignal): number {
  const evidenceById = new Map(bundle.evidence.map((item) => [item.evidence_id, item]));
  const weights = signal.evidence_ids.map((evidenceId) => {
    const evidence = evidenceById.get(evidenceId);
    if (!evidence) return 0;
    return sourceQualityWeight[evidence.source_quality] * authorityWeight[evidence.authority];
  });
  return weights.length === 0 ? 0 : weights.reduce((sum, value) => sum + value, 0) / weights.length;
}

function scoredSignals(bundle: DecisionEvidenceBundleV0): ScoredSignal[] {
  return bundle.signals
    .filter(isWeakSignal)
    .map((signal) => {
      const reliability = evidenceReliability(bundle, signal);
      const score =
        signalSeverityScore[signal.assessment] *
        (0.45 + 0.55 * reliability) *
        (0.55 + 0.45 * sampleRatio(signal));
      return {
        signal,
        bottleneck: signalBottleneckMap[signal.kind],
        score,
        evidenceReliability: reliability,
      };
    })
    .sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score;
      const priorityDifference =
        bottleneckPriority.indexOf(left.bottleneck) - bottleneckPriority.indexOf(right.bottleneck);
      if (priorityDifference !== 0) return priorityDifference;
      return left.signal.signal_id.localeCompare(right.signal.signal_id);
    });
}

function traceRule(
  trace: DiagnosticRuleTrace[],
  ruleId: string,
  fired: boolean,
  effect: string,
  evidenceIds: readonly string[] = [],
): void {
  trace.push({
    rule_id: ruleId,
    outcome: fired ? "FIRED" : "SKIPPED",
    effect,
    evidence_ids: sortedUnique(evidenceIds),
  });
}

function finalizeDiagnosis(bundleHash: string, body: DiagnosisBody): GrowthDiagnosisV0 {
  const normalizedBody: DiagnosisBody = {
    ...body,
    secondary_bottlenecks: uniqueInOrder(
      body.secondary_bottlenecks.filter((value) => value !== body.primary_bottleneck),
    ),
    supporting_evidence_ids: sortedUnique(body.supporting_evidence_ids),
    counterevidence_ids: sortedUnique(body.counterevidence_ids),
    alternative_explanations: sortedUnique(body.alternative_explanations),
    important_unknowns: sortedUnique(body.important_unknowns),
    prohibited_actions: sortByContractOrder(body.prohibited_actions, prohibitedActionValues),
    stop_conditions: sortByContractOrder(body.stop_conditions, stopConditionValues),
  };
  const diagnosisWithoutHash: DiagnosisWithoutHash = {
    diagnosis_id: `gdv0_${bundleHash.slice(0, 24)}`,
    bundle_hash: bundleHash,
    ...normalizedBody,
  };
  return growthDiagnosisV0Schema.parse({
    ...diagnosisWithoutHash,
    diagnosis_hash: sha256Canonical(diagnosisWithoutHash),
  });
}

function blockedDiagnosis(
  bundleHash: string,
  body: Pick<
    GrowthDiagnosisV0,
    | "status"
    | "primary_bottleneck"
    | "supporting_evidence_ids"
    | "important_unknowns"
    | "recommended_next_step"
    | "recommended_experiment_type"
    | "prohibited_actions"
    | "stop_conditions"
  > & {
    readonly alternative_explanations?: readonly string[];
    readonly counterevidence_ids?: readonly string[];
  },
): GrowthDiagnosisV0 {
  return finalizeDiagnosis(bundleHash, {
    status: body.status,
    primary_bottleneck: body.primary_bottleneck,
    secondary_bottlenecks: [],
    confidence: 0,
    supporting_evidence_ids: [...body.supporting_evidence_ids],
    counterevidence_ids: [...(body.counterevidence_ids ?? [])],
    alternative_explanations: [...(body.alternative_explanations ?? [])],
    important_unknowns: [...body.important_unknowns],
    recommended_next_step: body.recommended_next_step,
    recommended_experiment_type: body.recommended_experiment_type,
    prohibited_actions: [...body.prohibited_actions],
    stop_conditions: [...body.stop_conditions],
  });
}

function definitionBlocker(
  bundle: DecisionEvidenceBundleV0,
  primaryCandidate: ScoredSignal | undefined,
): { evidenceIds: string[]; unknowns: string[] } | undefined {
  const needsActivation = primaryCandidate?.signal.kind === "ACTIVATION_RATE";
  const needsRetention =
    primaryCandidate?.signal.kind === "RETENTION_RATE" ||
    primaryCandidate?.signal.kind === "REFUND_RATE";
  const needsMargin = primaryCandidate?.signal.kind === "CONTRIBUTION_MARGIN";
  const missing: string[] = [];
  const evidenceIds: string[] = [];

  for (const [required, label, gate] of [
    [needsActivation, "activation", bundle.definitions.activation],
    [needsRetention, "retention", bundle.definitions.retention],
    [needsMargin, "contribution margin", bundle.definitions.contribution_margin],
  ] as const) {
    if (required && gate.status !== "APPROVED") {
      missing.push(`${label} definition is ${gate.status.toLowerCase()}`);
      evidenceIds.push(...gate.evidence_ids);
    }
  }

  const measurementDefinitionIssue = bundle.measurement.issue_codes.some((code) =>
    definitionIssueCodes.has(code),
  );
  if (measurementDefinitionIssue && missing.length === 0) {
    missing.push("a required measurement definition is missing, unapproved, or conflicting");
    evidenceIds.push(...bundle.measurement.evidence_ids);
  }

  if (missing.length === 0) return undefined;
  return {
    evidenceIds: sortedUnique(evidenceIds),
    unknowns: missing.map((label) => `Diagnosis is blocked because ${label}.`),
  };
}

function unsafeToScale(bundle: DecisionEvidenceBundleV0): boolean {
  const unsafeSignalKinds = new Set([
    "ACTIVATION_RATE",
    "RETENTION_RATE",
    "MONETIZATION_RATE",
    "CONTRIBUTION_MARGIN",
    "REFUND_RATE",
    "CUSTOMER_QUALITY",
  ]);
  return (
    bundle.measurement.tracking_status !== "HEALTHY" ||
    bundle.measurement.growth_diagnosis_eligibility !== "ELIGIBLE" ||
    bundle.retention_window.status !== "COMPLETE" ||
    bundle.economics.cost_coverage !== "COMPLETE" ||
    bundle.definitions.activation.status !== "APPROVED" ||
    bundle.definitions.retention.status !== "APPROVED" ||
    bundle.definitions.contribution_margin.status !== "APPROVED" ||
    bundle.measurement.issue_codes.some((code) => economicsIssueCodes.has(code)) ||
    bundle.signals.some(
      (signal) =>
        signal.kind === "CONTRIBUTION_MARGIN" &&
        signal.observed_value !== undefined &&
        signal.observed_value < 0,
    ) ||
    bundle.signals.some((signal) => isWeakSignal(signal) && unsafeSignalKinds.has(signal.kind)) ||
    bundle.signals.some((signal) => isWeakSignal(signal) && !hasSufficientSample(signal))
  );
}

function confidenceFor(
  bundle: DecisionEvidenceBundleV0,
  primary: ScoredSignal,
  sameBottleneck: readonly ScoredSignal[],
  counterSignals: readonly DiagnosticSignal[],
): number {
  const base = primary.signal.assessment === "CRITICAL" ? 0.82 : 0.68;
  const evidence =
    sameBottleneck.reduce((sum, entry) => sum + entry.evidenceReliability, 0) /
    sameBottleneck.length;
  const sample =
    sameBottleneck.reduce((sum, entry) => sum + sampleRatio(entry.signal), 0) /
    sameBottleneck.length;
  const causal =
    sameBottleneck.reduce((sum, entry) => sum + causalWeight[entry.signal.causal_strength], 0) /
    sameBottleneck.length;
  const corroboration = Math.min(0.12, (sameBottleneck.length - 1) * 0.06);
  const counterPenalty = Math.min(0.2, counterSignals.length * 0.08);
  let confidence = base * evidence * (0.7 + 0.3 * sample) * causal + corroboration - counterPenalty;

  if (sameBottleneck.every((entry) => entry.signal.causal_strength === "CORRELATIONAL")) {
    confidence = Math.min(confidence, 0.74);
  }
  if (bundle.measurement.growth_diagnosis_eligibility === "REVIEW_REQUIRED") {
    confidence = Math.min(confidence, 0.58);
  }
  return Math.max(0, Math.min(0.95, Number(confidence.toFixed(2))));
}

function evidenceIdsForSignals(signals: readonly DiagnosticSignal[]): string[] {
  return sortedUnique(signals.flatMap((signal) => signal.evidence_ids));
}

function hasObservationalSupport(signals: readonly DiagnosticSignal[]): boolean {
  return signals.some(
    (signal) => signal.causal_strength === "NONE" || signal.causal_strength === "CORRELATIONAL",
  );
}

export function diagnoseGrowthWithTrace(input: unknown): DiagnosisWithTrace {
  const parsed = decisionEvidenceBundleV0Schema.parse(input);
  const bundle = normalizeBundle(parsed);
  const bundleHash = sha256Canonical(bundle);
  const trace: DiagnosticRuleTrace[] = [];
  const candidates = scoredSignals(bundle);
  const rawPrimaryCandidate = candidates[0];

  const unresolvedAuthoritativeConflicts = bundle.business_evidence_conflicts.filter(
    (conflict) => conflict.authority === "AUTHORITATIVE" && conflict.resolution === "UNRESOLVED",
  );
  traceRule(
    trace,
    "GDV0-GATE-001-AUTHORITATIVE-CONFLICT",
    unresolvedAuthoritativeConflicts.length > 0,
    "Conflicting authoritative business facts stop diagnosis.",
    unresolvedAuthoritativeConflicts.flatMap((conflict) => conflict.evidence_ids),
  );
  if (unresolvedAuthoritativeConflicts.length > 0) {
    return {
      diagnosis: blockedDiagnosis(bundleHash, {
        status: "BUSINESS_EVIDENCE_CONFLICT",
        primary_bottleneck: "UNKNOWN",
        supporting_evidence_ids: unresolvedAuthoritativeConflicts.flatMap(
          (conflict) => conflict.evidence_ids,
        ),
        important_unknowns: unresolvedAuthoritativeConflicts.map(
          (conflict) => `The authoritative value for ${conflict.field} is unresolved.`,
        ),
        recommended_next_step:
          "Resolve the authoritative business-fact conflict and issue a new evidence bundle before diagnosis.",
        recommended_experiment_type: "CONTRADICTION_RESOLUTION",
        prohibited_actions: [
          "EXECUTE_MARKETING_ACTION",
          "DRAW_MARKETING_BOTTLENECK_CONCLUSION",
          "SCALE_ACQUISITION",
          "CLAIM_CAUSATION",
        ],
        stop_conditions: ["AUTHORITATIVE_EVIDENCE_CONFLICT_REMAINS"],
      }),
      rule_trace: trace,
    };
  }

  const trackingBroken =
    bundle.measurement.tracking_status === "BROKEN" ||
    (bundle.measurement.growth_diagnosis_eligibility === "BLOCKED" &&
      bundle.measurement.issue_codes.some((code) => trackingIssueCodes.has(code))) ||
    (bundle.measurement.growth_diagnosis_eligibility === "BLOCKED" &&
      !bundle.measurement.issue_codes.some(
        (code) => definitionIssueCodes.has(code) || economicsIssueCodes.has(code),
      ));
  traceRule(
    trace,
    "GDV0-GATE-002-TRACKING",
    trackingBroken,
    "Broken or diagnosis-blocking tracking stops marketing diagnosis.",
    bundle.measurement.evidence_ids,
  );
  if (trackingBroken) {
    return {
      diagnosis: blockedDiagnosis(bundleHash, {
        status: "NEEDS_TRACKING_FIX",
        primary_bottleneck: "MEASUREMENT",
        supporting_evidence_ids: bundle.measurement.evidence_ids,
        important_unknowns: [
          `Measurement issues may be imitating a funnel problem: ${bundle.measurement.issue_codes.join(", ") || "unspecified tracking failure"}.`,
        ],
        recommended_next_step:
          "Repair and validate tracking, reconcile affected records, and issue a new eligible snapshot before marketing diagnosis.",
        recommended_experiment_type: "TRACKING_VALIDATION",
        prohibited_actions: [
          "EXECUTE_MARKETING_ACTION",
          "DRAW_MARKETING_BOTTLENECK_CONCLUSION",
          "SCALE_ACQUISITION",
          "CLAIM_CAUSATION",
        ],
        stop_conditions: ["TRACKING_NOT_HEALTHY"],
      }),
      rule_trace: trace,
    };
  }

  const missingDefinition = definitionBlocker(bundle, rawPrimaryCandidate);
  traceRule(
    trace,
    "GDV0-GATE-003-DEFINITIONS",
    Boolean(missingDefinition),
    "A missing or conflicting definition blocks only the conclusion that depends on it.",
    missingDefinition?.evidenceIds ?? [],
  );
  if (missingDefinition) {
    const activationBlocked =
      rawPrimaryCandidate?.signal.kind === "ACTIVATION_RATE" &&
      bundle.definitions.activation.status !== "APPROVED";
    return {
      diagnosis: blockedDiagnosis(bundleHash, {
        status: "NEEDS_DEFINITION",
        primary_bottleneck: "MEASUREMENT",
        supporting_evidence_ids: missingDefinition.evidenceIds,
        important_unknowns: missingDefinition.unknowns,
        recommended_next_step:
          "Approve or reconcile the business-specific metric definition, then rebuild the evidence bundle.",
        recommended_experiment_type: "DEFINITION_REVIEW",
        prohibited_actions: [
          "EXECUTE_MARKETING_ACTION",
          "DRAW_MARKETING_BOTTLENECK_CONCLUSION",
          ...(activationBlocked ? (["DRAW_ACTIVATION_CONCLUSION"] as const) : []),
          "SCALE_ACQUISITION",
          "CLAIM_CAUSATION",
        ],
        stop_conditions: ["REQUIRED_DEFINITION_MISSING_OR_CONFLICTING"],
      }),
      rule_trace: trace,
    };
  }

  const primaryNeedsRetentionWindow =
    rawPrimaryCandidate?.signal.kind === "RETENTION_RATE" ||
    rawPrimaryCandidate?.signal.kind === "REFUND_RATE";
  const retentionWindowIncomplete =
    primaryNeedsRetentionWindow && bundle.retention_window.status !== "COMPLETE";
  traceRule(
    trace,
    "GDV0-GATE-004-RETENTION-WINDOW",
    retentionWindowIncomplete,
    "An immature retention window cannot support a retention conclusion.",
    bundle.retention_window.evidence_ids,
  );
  if (retentionWindowIncomplete) {
    return {
      diagnosis: blockedDiagnosis(bundleHash, {
        status: "MEASUREMENT_WINDOW_INCOMPLETE",
        primary_bottleneck: "UNKNOWN",
        supporting_evidence_ids: bundle.retention_window.evidence_ids,
        important_unknowns: [
          `Only ${bundle.retention_window.observed_days} of ${bundle.retention_window.required_days} required retention days are observed.`,
        ],
        recommended_next_step:
          "Wait for the approved retention window to mature, then rebuild the snapshot without treating missing outcomes as zero.",
        recommended_experiment_type: "RETENTION_WINDOW_WAIT",
        prohibited_actions: [
          "EXECUTE_MARKETING_ACTION",
          "DRAW_RETENTION_CONCLUSION",
          "DRAW_MARKETING_BOTTLENECK_CONCLUSION",
          "SCALE_ACQUISITION",
          "CLAIM_CAUSATION",
        ],
        stop_conditions: ["RETENTION_WINDOW_NOT_MATURE"],
      }),
      rule_trace: trace,
    };
  }

  const economicEvidenceUnavailable =
    bundle.economics.cost_coverage !== "COMPLETE" ||
    bundle.measurement.issue_codes.some((code) => economicsIssueCodes.has(code));
  const primaryNeedsCompleteEconomics = rawPrimaryCandidate?.signal.kind === "CONTRIBUTION_MARGIN";
  const economicsUnavailable = primaryNeedsCompleteEconomics && economicEvidenceUnavailable;
  traceRule(
    trace,
    "GDV0-GATE-005-ECONOMICS",
    economicsUnavailable,
    "Incomplete costs block contribution-margin and scaling conclusions.",
    bundle.economics.evidence_ids,
  );
  if (economicsUnavailable) {
    return {
      diagnosis: blockedDiagnosis(bundleHash, {
        status: "ECONOMICS_UNAVAILABLE",
        primary_bottleneck: "UNKNOWN",
        supporting_evidence_ids: [
          ...bundle.economics.evidence_ids,
          ...bundle.measurement.evidence_ids,
        ],
        important_unknowns: [
          `Included-cost coverage is ${bundle.economics.cost_coverage.toLowerCase()}; contribution margin and safe scaling are unknown.`,
        ],
        recommended_next_step:
          "Reconcile every included cost and refund category under the approved contribution-margin definition.",
        recommended_experiment_type: "COST_RECONCILIATION",
        prohibited_actions: [
          "EXECUTE_MARKETING_ACTION",
          "DRAW_CONTRIBUTION_MARGIN_CONCLUSION",
          "DRAW_MARKETING_BOTTLENECK_CONCLUSION",
          "SCALE_ACQUISITION",
          "CLAIM_CAUSATION",
        ],
        stop_conditions: ["COST_COVERAGE_NOT_COMPLETE"],
      }),
      rule_trace: trace,
    };
  }

  const primaryCandidate = rawPrimaryCandidate;
  const customerResearchBlocked =
    primaryCandidate !== undefined &&
    qualitativeBottlenecks.has(primaryCandidate.bottleneck) &&
    (bundle.customer_research.status !== "SUFFICIENT" ||
      primaryCandidate.evidenceReliability < 0.55);
  traceRule(
    trace,
    "GDV0-GATE-006-CUSTOMER-EVIDENCE",
    customerResearchBlocked,
    "Qualitative demand, message, offer, price, or customer-quality conclusions require sufficient customer evidence.",
    [...bundle.customer_research.evidence_ids, ...(primaryCandidate?.signal.evidence_ids ?? [])],
  );
  if (customerResearchBlocked && primaryCandidate) {
    return {
      diagnosis: blockedDiagnosis(bundleHash, {
        status: "NEEDS_CUSTOMER_RESEARCH",
        primary_bottleneck: "UNKNOWN",
        supporting_evidence_ids: [
          ...bundle.customer_research.evidence_ids,
          ...primaryCandidate.signal.evidence_ids,
        ],
        important_unknowns: [
          `Customer evidence is ${bundle.customer_research.status.toLowerCase()} or too weak to distinguish ${primaryCandidate.bottleneck.toLowerCase()} from competing explanations.`,
        ],
        recommended_next_step:
          "Collect direct customer evidence that can distinguish the leading explanation from positioning, offer, price, and traffic-quality alternatives.",
        recommended_experiment_type: "CUSTOMER_INTERVIEWS",
        prohibited_actions: [
          "EXECUTE_MARKETING_ACTION",
          "DRAW_MARKETING_BOTTLENECK_CONCLUSION",
          "SCALE_ACQUISITION",
          "CLAIM_CAUSATION",
        ],
        stop_conditions: ["CUSTOMER_EVIDENCE_NOT_SUFFICIENT"],
      }),
      rule_trace: trace,
    };
  }

  const insufficientPrimarySample =
    primaryCandidate !== undefined && !hasSufficientSample(primaryCandidate.signal);
  traceRule(
    trace,
    "GDV0-GATE-007-SAMPLE",
    insufficientPrimarySample,
    "A leading signal below its declared minimum sample cannot become the primary diagnosis.",
    primaryCandidate?.signal.evidence_ids ?? [],
  );
  if (insufficientPrimarySample && primaryCandidate) {
    return {
      diagnosis: blockedDiagnosis(bundleHash, {
        status: "NEEDS_MORE_DATA",
        primary_bottleneck: "UNKNOWN",
        supporting_evidence_ids: primaryCandidate.signal.evidence_ids,
        important_unknowns: [
          `${primaryCandidate.signal.kind} has ${primaryCandidate.signal.sample_size?.observed ?? 0} observations but requires ${primaryCandidate.signal.sample_size?.minimum_required ?? "a declared minimum"}.`,
        ],
        recommended_next_step:
          "Collect the predeclared minimum sample with stable definitions and guardrails before selecting a primary bottleneck.",
        recommended_experiment_type: "DATA_COLLECTION",
        prohibited_actions: [
          "EXECUTE_MARKETING_ACTION",
          "DRAW_MARKETING_BOTTLENECK_CONCLUSION",
          "SCALE_ACQUISITION",
          "CLAIM_CAUSATION",
        ],
        stop_conditions: ["MINIMUM_SAMPLE_NOT_REACHED"],
      }),
      rule_trace: trace,
    };
  }

  const noDiagnosableSignal = primaryCandidate === undefined;
  traceRule(
    trace,
    "GDV0-RULE-008-NO-WEAK-SIGNAL",
    noDiagnosableSignal,
    "No sufficiently weak or critical signal leaves the bottleneck unknown.",
  );
  if (!primaryCandidate) {
    return {
      diagnosis: finalizeDiagnosis(bundleHash, {
        status: "UNKNOWN",
        primary_bottleneck: "UNKNOWN",
        secondary_bottlenecks: [],
        confidence: 0,
        supporting_evidence_ids: [],
        counterevidence_ids: [],
        alternative_explanations: [
          "The current bundle may omit the segment or stage where the meaningful loss occurs.",
        ],
        important_unknowns: [
          "No weak or critical signal with traceable evidence is present in the eligible bundle.",
        ],
        recommended_next_step:
          "Collect segment-level funnel, customer-quality, retention, and economic evidence before choosing an experiment.",
        recommended_experiment_type: "DATA_COLLECTION",
        prohibited_actions: [
          "EXECUTE_MARKETING_ACTION",
          "DRAW_MARKETING_BOTTLENECK_CONCLUSION",
          "SCALE_ACQUISITION",
          "CLAIM_CAUSATION",
        ],
        stop_conditions: ["EVIDENCE_GAP_REMAINS", "GUARDRAIL_HARM_OBSERVED"],
      }),
      rule_trace: trace,
    };
  }

  const candidateIsEligibleAsSecondary = (entry: ScoredSignal): boolean => {
    if (!hasSufficientSample(entry.signal)) return false;
    if (
      qualitativeBottlenecks.has(entry.bottleneck) &&
      (bundle.customer_research.status !== "SUFFICIENT" || entry.evidenceReliability < 0.55)
    ) {
      return false;
    }
    if (
      entry.signal.kind === "ACTIVATION_RATE" &&
      bundle.definitions.activation.status !== "APPROVED"
    ) {
      return false;
    }
    if (
      (entry.signal.kind === "RETENTION_RATE" || entry.signal.kind === "REFUND_RATE") &&
      (bundle.definitions.retention.status !== "APPROVED" ||
        bundle.retention_window.status !== "COMPLETE")
    ) {
      return false;
    }
    if (
      entry.signal.kind === "CONTRIBUTION_MARGIN" &&
      (bundle.definitions.contribution_margin.status !== "APPROVED" || economicEvidenceUnavailable)
    ) {
      return false;
    }
    return true;
  };
  const eligibleCandidates = candidates.filter(candidateIsEligibleAsSecondary);
  const primaryBottleneck = primaryCandidate.bottleneck as Exclude<
    BottleneckType,
    "MEASUREMENT" | "UNKNOWN"
  >;
  const sameBottleneck = eligibleCandidates.filter(
    (entry) => entry.bottleneck === primaryBottleneck,
  );
  const secondaryBottlenecks = eligibleCandidates
    .filter((entry) => entry.bottleneck !== primaryBottleneck)
    .map((entry) => entry.bottleneck)
    .filter((value, index, values) => values.indexOf(value) === index)
    .slice(0, 3);
  const counterSignals = bundle.signals.filter(
    (signal) => signalBottleneckMap[signal.kind] === primaryBottleneck && isCounterSignal(signal),
  );
  if (primaryBottleneck === "MONETIZATION") {
    counterSignals.push(
      ...bundle.signals.filter(
        (signal) =>
          ["PLATFORM_ROAS", "CUSTOMER_ACQUISITION_COST"].includes(signal.kind) &&
          isCounterSignal(signal),
      ),
    );
  }
  if (primaryBottleneck === "RETENTION") {
    counterSignals.push(
      ...bundle.signals.filter(
        (signal) =>
          ["PLATFORM_ROAS", "CUSTOMER_ACQUISITION_COST"].includes(signal.kind) &&
          isCounterSignal(signal),
      ),
    );
  }

  const supportingSignals = sameBottleneck.map((entry) => entry.signal);
  const supportingEvidenceIds = evidenceIdsForSignals(supportingSignals);
  const counterevidenceIds = evidenceIdsForSignals(counterSignals);
  const observationalSupport = hasObservationalSupport(supportingSignals);
  const alternatives = secondaryBottlenecks.map(
    (bottleneck) =>
      `${bottleneck.toLowerCase().replaceAll("_", " ")} is a competing explanation supported by a weaker eligible signal.`,
  );
  if (counterevidenceIds.length > 0) {
    alternatives.push(
      "Counterevidence suggests the apparent bottleneck may vary by segment, cohort, or source.",
    );
  }
  if (observationalSupport) {
    alternatives.push(
      "The observed association may reflect audience mix, seasonality, product changes, or another confounder rather than a causal mechanism.",
    );
  }
  const platformRoasStrong = bundle.signals.some(
    (signal) => signal.kind === "PLATFORM_ROAS" && isCounterSignal(signal),
  );
  const marginWeak = bundle.signals.some(
    (signal) => signal.kind === "CONTRIBUTION_MARGIN" && isWeakSignal(signal),
  );
  if (platformRoasStrong && marginWeak) {
    alternatives.push(
      "Platform-reported ROAS may omit refunds, fees, fulfillment, or other included contribution-margin costs.",
    );
  }

  const importantUnknowns = bundle.signals
    .filter((signal) => signal.assessment === "UNKNOWN")
    .map((signal) => `${signal.kind} remains unmeasured or unresolved.`);
  if (observationalSupport) {
    importantUnknowns.push("The causal mechanism has not been established by a controlled design.");
  }
  if (bundle.customer_research.status !== "SUFFICIENT") {
    importantUnknowns.push("Direct customer evidence is not yet sufficient.");
  }
  const excludedSecondaryCandidates = candidates.filter(
    (entry) => entry !== primaryCandidate && !candidateIsEligibleAsSecondary(entry),
  );
  if (excludedSecondaryCandidates.some((entry) => !hasSufficientSample(entry.signal))) {
    importantUnknowns.push(
      "One or more secondary signals are below their declared minimum sample.",
    );
  }
  if (
    excludedSecondaryCandidates.some(
      (entry) =>
        qualitativeBottlenecks.has(entry.bottleneck) &&
        (bundle.customer_research.status !== "SUFFICIENT" || entry.evidenceReliability < 0.55),
    )
  ) {
    importantUnknowns.push(
      "One or more qualitative secondary signals lack sufficient direct customer evidence.",
    );
  }
  if (bundle.retention_window.status !== "COMPLETE") {
    importantUnknowns.push("Retention maturity is unavailable for safe scaling.");
  }
  if (economicEvidenceUnavailable) {
    importantUnknowns.push("Complete contribution-margin economics are unavailable.");
  }
  if (bundle.definitions.contribution_margin.status !== "APPROVED") {
    importantUnknowns.push("The contribution-margin definition is not approved.");
  }

  const prohibitedActions: ProhibitedAction[] = ["EXECUTE_MARKETING_ACTION"];
  if (unsafeToScale(bundle)) prohibitedActions.push("SCALE_ACQUISITION");
  if (observationalSupport) prohibitedActions.push("CLAIM_CAUSATION");
  if (economicEvidenceUnavailable || bundle.definitions.contribution_margin.status !== "APPROVED") {
    prohibitedActions.push("DRAW_CONTRIBUTION_MARGIN_CONCLUSION");
  }
  if (
    bundle.retention_window.status !== "COMPLETE" ||
    bundle.definitions.retention.status !== "APPROVED"
  ) {
    prohibitedActions.push("DRAW_RETENTION_CONCLUSION");
  }
  if (bundle.definitions.activation.status !== "APPROVED") {
    prohibitedActions.push("DRAW_ACTIVATION_CONCLUSION");
  }
  if (primaryBottleneck === "PRICING") prohibitedActions.push("CHANGE_PRICING_WITHOUT_APPROVAL");
  if (["ACTIVATION", "RETENTION", "ONBOARDING"].includes(primaryBottleneck)) {
    prohibitedActions.push("MAKE_MAJOR_PRODUCT_CHANGE_WITHOUT_APPROVAL");
  }

  const stopConditions: StopCondition[] = [
    "TRACKING_DEGRADES_OR_DEFINITION_DRIFTS",
    "GUARDRAIL_HARM_OBSERVED",
  ];
  if (bundle.retention_window.status !== "COMPLETE") {
    stopConditions.push("RETENTION_WINDOW_NOT_MATURE");
  }
  if (economicEvidenceUnavailable) stopConditions.push("COST_COVERAGE_NOT_COMPLETE");
  if (
    bundle.definitions.activation.status !== "APPROVED" ||
    bundle.definitions.retention.status !== "APPROVED" ||
    bundle.definitions.contribution_margin.status !== "APPROVED"
  ) {
    stopConditions.push("REQUIRED_DEFINITION_MISSING_OR_CONFLICTING");
  }
  if (["ACTIVATION", "RETENTION", "MONETIZATION", "ACQUISITION"].includes(primaryBottleneck)) {
    stopConditions.push("RETENTION_OR_REFUNDS_WORSEN", "CONTRIBUTION_MARGIN_TURNS_NEGATIVE");
  }

  traceRule(
    trace,
    "GDV0-RULE-009-RANK-BOTTLENECK",
    true,
    `The highest eligible evidence-weighted loss maps to ${primaryBottleneck}.`,
    supportingEvidenceIds,
  );
  traceRule(
    trace,
    "GDV0-GUARD-010-NO-CAUSAL-CLAIM",
    observationalSupport,
    "Observational evidence permits a bottleneck hypothesis, not a causal claim.",
    supportingEvidenceIds,
  );
  traceRule(
    trace,
    "GDV0-GUARD-011-SCALE-SAFETY",
    unsafeToScale(bundle),
    "Weak activation, retention, refunds, customer quality, economics, tracking, definitions, or sample size prohibits acquisition scaling.",
    evidenceIdsForSignals(
      bundle.signals.filter(
        (signal) =>
          isWeakSignal(signal) &&
          [
            "ACTIVATION_RATE",
            "RETENTION_RATE",
            "MONETIZATION_RATE",
            "CONTRIBUTION_MARGIN",
            "REFUND_RATE",
            "CUSTOMER_QUALITY",
          ].includes(signal.kind),
      ),
    ),
  );

  return {
    diagnosis: finalizeDiagnosis(bundleHash, {
      status: "DIAGNOSIS_AVAILABLE",
      primary_bottleneck: primaryBottleneck,
      secondary_bottlenecks: secondaryBottlenecks,
      confidence: confidenceFor(bundle, primaryCandidate, sameBottleneck, counterSignals),
      supporting_evidence_ids: supportingEvidenceIds,
      counterevidence_ids: counterevidenceIds,
      alternative_explanations: alternatives,
      important_unknowns: importantUnknowns,
      recommended_next_step: bottleneckNextStepMap[primaryBottleneck],
      recommended_experiment_type: bottleneckExperimentMap[primaryBottleneck],
      prohibited_actions: prohibitedActions,
      stop_conditions: stopConditions,
    }),
    rule_trace: trace,
  };
}

export function diagnoseGrowth(input: unknown): GrowthDiagnosisV0 {
  return diagnoseGrowthWithTrace(input).diagnosis;
}

export function verifyGrowthDiagnosis(input: unknown): boolean {
  const parsed = growthDiagnosisV0Schema.safeParse(input);
  if (!parsed.success) return false;
  const body: DiagnosisBody = {
    status: parsed.data.status,
    primary_bottleneck: parsed.data.primary_bottleneck,
    secondary_bottlenecks: parsed.data.secondary_bottlenecks,
    confidence: parsed.data.confidence,
    supporting_evidence_ids: parsed.data.supporting_evidence_ids,
    counterevidence_ids: parsed.data.counterevidence_ids,
    alternative_explanations: parsed.data.alternative_explanations,
    important_unknowns: parsed.data.important_unknowns,
    recommended_next_step: parsed.data.recommended_next_step,
    recommended_experiment_type: parsed.data.recommended_experiment_type,
    prohibited_actions: parsed.data.prohibited_actions,
    stop_conditions: parsed.data.stop_conditions,
  };
  const reproduced = finalizeDiagnosis(parsed.data.bundle_hash, body);
  return sha256Canonical(parsed.data) === sha256Canonical(reproduced);
}
