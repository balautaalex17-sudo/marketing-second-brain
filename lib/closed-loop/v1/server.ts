import "server-only";

import { z } from "zod";

import {
  deepFreeze,
  experimentDefinitionSchema,
  isDeepFrozen,
  type DeepReadonly,
  type ExperimentRecord,
} from "../../experiment-ledger/v0";
import { createExperiment, verifyExperimentRecord } from "../../experiment-ledger/v0/experiment";
import {
  EXPERIMENT_PLANNER_V2_POLICY_VERSION,
  EXPERIMENT_PLANNER_V2_SCHEMA_VERSION,
  createExperimentPlanV2,
  verifyExperimentPlanV2,
  type PlannerV2CandidateReview,
} from "../../experiment-planner/v2";
import type { GovernedExperimentBlueprint } from "../../experiment-planner/v0";
import {
  decisionEvidenceInputSchema,
  type DecisionEvidenceBundle,
  type DecisionEvidenceInput,
} from "../../decision-context/v0/contract";
import { sha256Canonical, sha256PostgresJsonb } from "../../decision-context/v0/canonical";
import { buildDecisionEvidenceBundle } from "../../decision-context/v0/server";
import { verifyGrowthDiagnosis } from "../../growth-diagnostician/v0";
import {
  projectDecisionEvidenceBundleForGrowthDiagnosis,
  verifyDecisionEvidenceBundleForDiagnosis,
  GROWTH_DIAGNOSIS_DECISION_EVIDENCE_ADAPTER_VERSION,
  GROWTH_DIAGNOSIS_DECISION_EVIDENCE_SERVICE_VERSION,
  type DecisionEvidenceGrowthDiagnosis,
} from "../../growth-diagnostician/v0/integration";
import {
  asBestEffortOperationalReporter,
  boundedOperationalDuration,
  operationalErrorCode,
  projectExperimentDraftStatus,
  reportOperationally,
  type OperationalReporter,
} from "../../observability";

export const READ_ONLY_CLOSED_LOOP_V1_SCHEMA_VERSION = "read-only-closed-loop.v1.0" as const;
export const READ_ONLY_CLOSED_LOOP_FRESHNESS_POLICY = Object.freeze({
  maximum_context_age_hours: 48,
  maximum_knowledge_age_hours: 96,
});

const closedLoopInputSchema = z.strictObject({
  decision_context_input: decisionEvidenceInputSchema,
  planned_at: z.iso.datetime(),
  freshness_policy: z.strictObject({
    maximum_context_age_hours: z.literal(
      READ_ONLY_CLOSED_LOOP_FRESHNESS_POLICY.maximum_context_age_hours,
    ),
    maximum_knowledge_age_hours: z.literal(
      READ_ONLY_CLOSED_LOOP_FRESHNESS_POLICY.maximum_knowledge_age_hours,
    ),
  }),
});

export interface ClosedLoopCandidateProposalV1 {
  readonly candidates: readonly GovernedExperimentBlueprint[];
  readonly reviews: readonly PlannerV2CandidateReview[];
}

export interface ClosedLoopDraftPreconditionV1 {
  readonly schema_version: "closed-loop-draft-precondition.v1";
  readonly tenant_id: string;
  readonly business_id: string;
  readonly decision_evidence_bundle_hash: string;
  readonly diagnosis_hash: string;
  readonly planner_proposal_hash: string;
  readonly ledger_definition_hash: string;
  readonly product_context_hash: string;
  readonly product_memory_snapshot_hash: string;
  readonly measurement_snapshot_id: string;
  readonly measurement_snapshot_hash: string;
  readonly professional_release_id: string;
  readonly professional_release_hash: string;
  readonly route_plan_hash: string;
  readonly product_source_revision: string;
  readonly professional_source_revision: string;
  readonly metric_definition_versions: Readonly<Record<string, number>>;
  readonly quality_assessment_ids: readonly string[];
  readonly precondition_hash: string;
}

export interface ClosedLoopAtomicDraftReceiptV1 {
  readonly experiment: DeepReadonly<ExperimentRecord>;
  readonly atomic_precondition_applied: true;
  readonly checked_precondition_hash: string;
}

export interface ReadOnlyClosedLoopV1Dependencies {
  readonly buildDecisionContext?: (input: DecisionEvidenceInput) => Promise<DecisionEvidenceBundle>;
  readonly diagnose?: (
    bundle: DecisionEvidenceBundle,
  ) => DecisionEvidenceGrowthDiagnosis | Promise<DecisionEvidenceGrowthDiagnosis>;
  readonly proposeCandidates: (input: {
    readonly decision_context: DecisionEvidenceBundle;
    readonly diagnosis: DecisionEvidenceGrowthDiagnosis;
  }) => ClosedLoopCandidateProposalV1 | Promise<ClosedLoopCandidateProposalV1>;
  readonly persistDraft?: (
    input: Readonly<{
      experiment: DeepReadonly<ExperimentRecord>;
      precondition: DeepReadonly<ClosedLoopDraftPreconditionV1>;
    }>,
  ) => Promise<ClosedLoopAtomicDraftReceiptV1>;
  readonly operationalReporter?: OperationalReporter;
  readonly clockMs?: () => number;
}

export interface ClosedLoopAuditTraceV1 {
  readonly decision_context: {
    readonly bundle_hash: string;
    readonly product_context_hash: string;
    readonly product_memory_snapshot_hash: string;
    readonly measurement_snapshot_id: string | null;
    readonly measurement_snapshot_hash: string | null;
    readonly professional_release_id: string | null;
    readonly professional_release_hash: string;
    readonly route_plan_hash: string | null;
  };
  readonly why_this_diagnosis: {
    readonly diagnosis_hash: string;
    readonly status: DecisionEvidenceGrowthDiagnosis["diagnosis"]["status"];
    readonly primary_bottleneck: string | null;
    readonly supporting_evidence_ids: readonly string[];
    readonly counterevidence_ids: readonly string[];
    readonly important_unknowns: readonly string[];
    readonly rule_trace: DecisionEvidenceGrowthDiagnosis["rule_trace"];
  };
  readonly why_this_experiment: DeepReadonly<PlannerV2CandidateReview> | null;
  readonly evidence_used: readonly string[];
  readonly evidence_omitted: DecisionEvidenceBundle["provenance"]["omission_audit"];
  readonly blockers_applied: readonly {
    readonly candidate_id: string;
    readonly status: "ELIGIBLE" | "INELIGIBLE";
    readonly reason_codes: readonly string[];
  }[];
  readonly trace_hash: string;
}

export interface ReadOnlyClosedLoopV1Result {
  readonly schema_version: typeof READ_ONLY_CLOSED_LOOP_V1_SCHEMA_VERSION;
  readonly status: "DRAFT_PERSISTED" | "BLOCKED";
  readonly tenant_id: string;
  readonly business_id: string;
  readonly decision_evidence_bundle_hash: string;
  readonly diagnosis_hash: string;
  readonly planner_plan_hash: string;
  readonly selected_candidate_id: string | null;
  readonly ledger_experiment_id: string | null;
  readonly ledger_definition_hash: string | null;
  readonly blocked_reason_codes: readonly string[];
  readonly audit_trace: ClosedLoopAuditTraceV1;
  readonly human_review: {
    readonly status: "PENDING_HUMAN_REVIEW";
    readonly draft_transition_authorized: false;
    readonly execution_authorized: false;
  };
  readonly draft_only: true;
  readonly advisory_only: true;
  readonly execution_port_present: false;
  readonly action_authorized: false;
  readonly spend_authorized: false;
  readonly publish_authorized: false;
  readonly campaign_changes_authorized: false;
  readonly lesson_promotion_authorized: false;
  readonly result_hash: string;
}

function sameCanonical(left: unknown, right: unknown): boolean {
  return sha256Canonical(left) === sha256Canonical(right);
}

function assertDiagnosisPins(
  bundle: DecisionEvidenceBundle,
  diagnosis: DecisionEvidenceGrowthDiagnosis,
): void {
  if (!verifyDecisionEvidenceBundleForDiagnosis(bundle)) {
    throw new Error("Closed-loop Decision Context hash verification failed.");
  }
  if (
    !isDeepFrozen(diagnosis) ||
    diagnosis.service_version !== GROWTH_DIAGNOSIS_DECISION_EVIDENCE_SERVICE_VERSION ||
    diagnosis.adapter_version !== GROWTH_DIAGNOSIS_DECISION_EVIDENCE_ADAPTER_VERSION ||
    !verifyGrowthDiagnosis(diagnosis.diagnosis) ||
    diagnosis.diagnostic_projection_hash !== diagnosis.diagnosis.bundle_hash ||
    diagnosis.advisory_only !== true ||
    diagnosis.read_only !== true ||
    diagnosis.actions_enabled !== false
  ) {
    throw new Error("Closed-loop diagnosis integrity verification failed.");
  }
  const { business_model_fact_id: businessModelFactId, ...actualPins } = diagnosis.evidence_pins;
  const expectedPins = {
    decision_evidence_bundle_version: bundle.decision_evidence_bundle_version,
    decision_evidence_bundle_hash: bundle.provenance.bundle_hash,
    tenant_id: bundle.tenant_id,
    business_id: bundle.business_id,
    product_context_hash: bundle.product.product_context_hash,
    product_memory_snapshot_hash: bundle.product.product_memory_snapshot_hash,
    measurement_snapshot_id: bundle.measurement.snapshot_id,
    measurement_snapshot_hash: bundle.measurement.snapshot_hash,
    measurement_window: bundle.measurement.window,
    definition_versions: bundle.measurement.definition_versions,
    quality_assessments: bundle.measurement.quality_assessments,
    source_watermark_ids: bundle.measurement.source_watermarks.map((record) => record.id),
    financial_coverage_ids: bundle.measurement.financial_coverage.map((record) => record.id),
    attribution_claim_ids: bundle.measurement.attribution_claims.map((record) => record.id),
    allowed_uses: bundle.measurement.allowed_uses,
    blocked_uses: bundle.measurement.blocked_uses,
    blocking_reasons: bundle.measurement.blocking_reasons,
    professional_release_id: bundle.professional.release_id,
    professional_release_hash: bundle.professional.release_hash,
    professional_evidence_hash: bundle.professional.evidence_hash,
    professional_route_plan_hash: bundle.professional.route_plan_hash,
    included_record_ids: bundle.provenance.included_record_ids,
    omission_audit: bundle.provenance.omission_audit,
  };
  const verifiedFactIds = new Set(
    bundle.product.verified_facts.map((record) => String(record.record_id ?? record.id ?? "")),
  );
  if (
    !sameCanonical(actualPins, expectedPins) ||
    !verifiedFactIds.has(businessModelFactId) ||
    !bundle.provenance.included_record_ids.includes(businessModelFactId)
  ) {
    throw new Error("Closed-loop diagnosis pins diverged from authoritative Decision Context.");
  }
}

function metricVersions(bundle: DecisionEvidenceBundle): Readonly<Record<string, number>> {
  return Object.fromEntries(
    bundle.measurement.definition_versions
      .filter((definition) => definition.record_kind === "METRIC_DEFINITION")
      .map((definition) => [definition.key, definition.version]),
  );
}

function assertLedgerPins(
  bundle: DecisionEvidenceBundle,
  diagnosis: DecisionEvidenceGrowthDiagnosis,
  review: DeepReadonly<PlannerV2CandidateReview>,
  experiment: DeepReadonly<ExperimentRecord>,
): void {
  const expectedQualityIds = bundle.measurement.quality_assessments
    .map((quality) => quality.id)
    .sort();
  const actualQualityIds = [...experiment.context_pins.quality_assessment_ids].sort();
  const availableMetricVersions = metricVersions(bundle);
  const requiredMetricVersionsValid = Object.entries(review.required_metric_versions).every(
    ([key, version]) => availableMetricVersions[key] === version,
  );
  if (
    experiment.tenant_id !== bundle.tenant_id ||
    experiment.business_id !== bundle.business_id ||
    experiment.context_pins.product_context_hash !== bundle.product.product_context_hash ||
    experiment.context_pins.product_memory_snapshot_hash !==
      bundle.product.product_memory_snapshot_hash ||
    experiment.measurement_snapshot.snapshot_id !== bundle.measurement.snapshot_id ||
    experiment.context_pins.measurement_snapshot_hash !== bundle.measurement.snapshot_hash ||
    experiment.measurement_snapshot.content_hash !== bundle.measurement.snapshot_hash ||
    experiment.context_pins.professional_release_hash !== bundle.professional.release_hash ||
    experiment.context_pins.route_plan_hash !== bundle.professional.route_plan_hash ||
    experiment.context_pins.diagnosis_hash !== diagnosis.diagnosis.diagnosis_hash ||
    experiment.diagnosis_reference.diagnosis_hash !== diagnosis.diagnosis.diagnosis_hash ||
    !sameCanonical(
      experiment.context_pins.metric_definition_versions,
      review.required_metric_versions,
    ) ||
    !requiredMetricVersionsValid ||
    !sameCanonical(actualQualityIds, expectedQualityIds)
  ) {
    throw new Error("Closed-loop Ledger draft pins diverged from the verified evidence chain.");
  }
}

function auditTrace(
  bundle: DecisionEvidenceBundle,
  diagnosis: DecisionEvidenceGrowthDiagnosis,
  plan: ReturnType<typeof createExperimentPlanV2>,
): DeepReadonly<ClosedLoopAuditTraceV1> {
  const evidenceUsed = new Set([
    ...diagnosis.diagnosis.supporting_evidence_ids,
    ...diagnosis.diagnosis.counterevidence_ids,
    ...(plan.selected_review?.basis_record_ids ?? []),
    ...(plan.selected_review?.diagnosis.supporting_evidence_ids ?? []),
    ...(plan.selected_review?.diagnosis.counterevidence_ids ?? []),
  ]);
  const evidenceOmitted = [
    ...bundle.provenance.omission_audit,
    ...bundle.provenance.included_record_ids
      .filter((recordId) => !evidenceUsed.has(recordId))
      .map((recordId) => ({
        record_id: recordId,
        reason: "NOT_SELECTED_BY_DIAGNOSIS_OR_EXPERIMENT",
      })),
  ];
  const body: Omit<ClosedLoopAuditTraceV1, "trace_hash"> = {
    decision_context: {
      bundle_hash: bundle.provenance.bundle_hash,
      product_context_hash: bundle.product.product_context_hash,
      product_memory_snapshot_hash: bundle.product.product_memory_snapshot_hash,
      measurement_snapshot_id: bundle.measurement.snapshot_id,
      measurement_snapshot_hash: bundle.measurement.snapshot_hash,
      professional_release_id: bundle.professional.release_id,
      professional_release_hash: bundle.professional.release_hash,
      route_plan_hash: bundle.professional.route_plan_hash,
    },
    why_this_diagnosis: {
      diagnosis_hash: diagnosis.diagnosis.diagnosis_hash,
      status: diagnosis.diagnosis.status,
      primary_bottleneck: diagnosis.diagnosis.primary_bottleneck,
      supporting_evidence_ids: diagnosis.diagnosis.supporting_evidence_ids,
      counterevidence_ids: diagnosis.diagnosis.counterevidence_ids,
      important_unknowns: diagnosis.diagnosis.important_unknowns,
      rule_trace: diagnosis.rule_trace,
    },
    why_this_experiment: plan.selected_review,
    evidence_used: [...evidenceUsed]
      .filter((recordId) => bundle.provenance.included_record_ids.includes(recordId))
      .sort(),
    evidence_omitted: evidenceOmitted,
    blockers_applied: plan.ranked_candidates.map((candidate) => ({
      candidate_id: candidate.candidate_id,
      status: candidate.status,
      reason_codes: candidate.blocked_reason_codes,
    })),
  };
  return deepFreeze({ ...body, trace_hash: sha256Canonical(body) });
}

function finalize(
  body: Omit<ReadOnlyClosedLoopV1Result, "result_hash">,
): DeepReadonly<ReadOnlyClosedLoopV1Result> {
  return deepFreeze({ ...body, result_hash: sha256Canonical(body) });
}

function draftPrecondition(
  bundle: DecisionEvidenceBundle,
  diagnosis: DecisionEvidenceGrowthDiagnosis,
  plannerProposalHash: string,
  experiment: DeepReadonly<ExperimentRecord>,
): DeepReadonly<ClosedLoopDraftPreconditionV1> {
  const requiredPin = (value: string | null, label: string): string => {
    if (!value) throw new Error(`Closed-loop ${label} is required for atomic DRAFT persistence.`);
    return value;
  };
  const body = {
    schema_version: "closed-loop-draft-precondition.v1" as const,
    tenant_id: bundle.tenant_id,
    business_id: bundle.business_id,
    decision_evidence_bundle_hash: bundle.provenance.bundle_hash,
    diagnosis_hash: diagnosis.diagnosis.diagnosis_hash,
    planner_proposal_hash: plannerProposalHash,
    ledger_definition_hash: experiment.definition_hash,
    product_context_hash: bundle.product.product_context_hash,
    product_memory_snapshot_hash: bundle.product.product_memory_snapshot_hash,
    measurement_snapshot_id: requiredPin(bundle.measurement.snapshot_id, "Measurement snapshot ID"),
    measurement_snapshot_hash: requiredPin(
      bundle.measurement.snapshot_hash,
      "Measurement snapshot hash",
    ),
    professional_release_id: requiredPin(bundle.professional.release_id, "Professional release ID"),
    professional_release_hash: requiredPin(
      bundle.professional.release_hash,
      "Professional release hash",
    ),
    route_plan_hash: requiredPin(bundle.professional.route_plan_hash, "route plan hash"),
    product_source_revision: requiredPin(
      bundle.provenance.authority_revision?.product_revision ?? null,
      "Product source revision",
    ),
    professional_source_revision: requiredPin(
      bundle.provenance.authority_revision?.professional_revision ?? null,
      "Professional source revision",
    ),
    metric_definition_versions: {
      ...experiment.context_pins.metric_definition_versions,
    },
    quality_assessment_ids: [...experiment.context_pins.quality_assessment_ids].sort(),
  };
  return deepFreeze({ ...body, precondition_hash: sha256PostgresJsonb(body) });
}

export function createReadOnlyClosedLoopV1Orchestrator(
  dependencies: ReadOnlyClosedLoopV1Dependencies,
) {
  const buildContext = dependencies.buildDecisionContext ?? buildDecisionEvidenceBundle;
  const diagnose = dependencies.diagnose ?? projectDecisionEvidenceBundleForGrowthDiagnosis;
  const persistDraft = dependencies.persistDraft;
  const reporter = asBestEffortOperationalReporter(dependencies.operationalReporter);
  const clockMs = dependencies.clockMs ?? Date.now;

  return Object.freeze({
    async run(rawInput: unknown): Promise<DeepReadonly<ReadOnlyClosedLoopV1Result>> {
      const startedAtMs = clockMs();
      const input = closedLoopInputSchema.parse(rawInput);
      const requestedUses = new Set(input.decision_context_input.requestedUses);
      if (!requestedUses.has("EXPERIMENT_ANALYSIS") || !requestedUses.has("GROWTH_DIAGNOSIS")) {
        throw new Error(
          "Closed-loop planning requires EXPERIMENT_ANALYSIS and GROWTH_DIAGNOSIS eligibility checks.",
        );
      }

      const bundle = await buildContext(input.decision_context_input);
      const diagnosis = await diagnose(bundle);
      assertDiagnosisPins(bundle, diagnosis);
      const proposal = await dependencies.proposeCandidates({
        decision_context: bundle,
        diagnosis,
      });
      const plan = createExperimentPlanV2({
        planner_input: {
          decision_context: bundle,
          diagnosis,
          candidates: proposal.candidates,
          planned_at: input.planned_at,
          freshness_policy: input.freshness_policy,
        },
        reviews: proposal.reviews,
      });
      if (!verifyExperimentPlanV2(plan)) {
        throw new Error("Closed-loop Planner v2 integrity verification failed.");
      }
      const trace = auditTrace(bundle, diagnosis, plan);
      const common = {
        schema_version: READ_ONLY_CLOSED_LOOP_V1_SCHEMA_VERSION,
        tenant_id: bundle.tenant_id,
        business_id: bundle.business_id,
        decision_evidence_bundle_hash: bundle.provenance.bundle_hash,
        diagnosis_hash: diagnosis.diagnosis.diagnosis_hash,
        planner_plan_hash: plan.plan_hash,
        selected_candidate_id: plan.selected_candidate_id,
        audit_trace: trace,
        human_review: {
          status: "PENDING_HUMAN_REVIEW" as const,
          draft_transition_authorized: false as const,
          execution_authorized: false as const,
        },
        draft_only: true as const,
        advisory_only: true as const,
        execution_port_present: false as const,
        action_authorized: false as const,
        spend_authorized: false as const,
        publish_authorized: false as const,
        campaign_changes_authorized: false as const,
        lesson_promotion_authorized: false as const,
      };
      const reportContext = {
        correlationReference: `closed-loop:${plan.plan_id}`,
        scope: { tenantId: bundle.tenant_id, businessId: bundle.business_id },
        versionRefs: [
          READ_ONLY_CLOSED_LOOP_V1_SCHEMA_VERSION,
          EXPERIMENT_PLANNER_V2_SCHEMA_VERSION,
          EXPERIMENT_PLANNER_V2_POLICY_VERSION,
        ],
        artifactHashes: [
          bundle.provenance.bundle_hash,
          diagnosis.diagnosis.diagnosis_hash,
          plan.plan_hash,
          trace.trace_hash,
        ],
      } as const;

      if (plan.status === "BLOCKED" || !plan.selected_review || !plan.ledger_draft) {
        await reportOperationally(reporter, () => ({
          ...reportContext,
          stage: "PLAN",
          signal: projectExperimentDraftStatus({
            status: "BLOCKED",
            candidateCount: proposal.candidates.length,
            blockedReasonCodes: plan.blocked_reason_codes,
            durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
          }),
        }));
        return finalize({
          ...common,
          status: "BLOCKED",
          ledger_experiment_id: null,
          ledger_definition_hash: null,
          blocked_reason_codes: plan.blocked_reason_codes,
        });
      }

      const experiment = createExperiment(experimentDefinitionSchema.parse(plan.ledger_draft));
      if (!verifyExperimentRecord(experiment) || experiment.state !== "DRAFT") {
        throw new Error("Closed-loop Ledger draft failed immutable contract verification.");
      }
      assertLedgerPins(bundle, diagnosis, plan.selected_review, experiment);
      try {
        const currentBundle = await buildContext(input.decision_context_input);
        if (!sameCanonical(currentBundle, bundle)) {
          throw new Error("Closed-loop evidence changed before Ledger DRAFT persistence.");
        }
        const currentDiagnosis = await diagnose(currentBundle);
        assertDiagnosisPins(currentBundle, currentDiagnosis);
        if (!sameCanonical(currentDiagnosis, diagnosis)) {
          throw new Error("Closed-loop diagnosis changed before Ledger DRAFT persistence.");
        }
        if (!persistDraft) {
          throw new Error(
            "Closed-loop DRAFT persistence requires an atomic authoritative-precondition adapter.",
          );
        }
        const precondition = draftPrecondition(
          currentBundle,
          currentDiagnosis,
          plan.plan_hash,
          experiment,
        );
        const receipt = await persistDraft({ experiment, precondition });
        const persisted = receipt.experiment;
        if (
          receipt.atomic_precondition_applied !== true ||
          receipt.checked_precondition_hash !== precondition.precondition_hash ||
          !isDeepFrozen(persisted) ||
          !verifyExperimentRecord(persisted) ||
          persisted.state !== "DRAFT" ||
          persisted.experiment_id !== experiment.experiment_id ||
          persisted.definition_hash !== experiment.definition_hash
        ) {
          throw new Error("Closed-loop persistence receipt does not match the immutable DRAFT.");
        }
        await reportOperationally(reporter, () => ({
          ...reportContext,
          stage: "TERMINAL",
          artifactHashes: [...reportContext.artifactHashes, persisted.definition_hash],
          signal: projectExperimentDraftStatus({
            status: "CREATED",
            candidateCount: proposal.candidates.length,
            durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
          }),
        }));
        return finalize({
          ...common,
          status: "DRAFT_PERSISTED",
          ledger_experiment_id: persisted.experiment_id,
          ledger_definition_hash: persisted.definition_hash,
          blocked_reason_codes: [],
        });
      } catch (error) {
        await reportOperationally(reporter, () => ({
          ...reportContext,
          stage: "TERMINAL",
          signal: projectExperimentDraftStatus({
            status: "PERSIST_FAILED",
            candidateCount: proposal.candidates.length,
            blockedReasonCodes: [operationalErrorCode(error, "LEDGER_DRAFT_PERSIST_FAILED")],
            durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
          }),
        }));
        throw error;
      }
    },
  });
}
