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
import { persistExperimentLedgerExperiment } from "../../experiment-ledger/v0/persistence-service";
import {
  createExperimentPlanV1,
  type ExperimentCandidateAssessmentV1,
} from "../../experiment-planner/v1";
import type { GovernedExperimentBlueprint } from "../../experiment-planner/v0";
import {
  decisionEvidenceInputSchema,
  type DecisionEvidenceBundle,
  type DecisionEvidenceInput,
} from "../../decision-context/v0/contract";
import { sha256Canonical } from "../../decision-context/v0/canonical";
import { buildDecisionEvidenceBundle } from "../../decision-context/v0/server";
import {
  projectDecisionEvidenceBundleForGrowthDiagnosis,
  type DecisionEvidenceGrowthDiagnosis,
} from "../../growth-diagnostician/v0/integration";

export const READ_ONLY_CLOSED_LOOP_SCHEMA_VERSION = "read-only-closed-loop.v0.1" as const;

const closedLoopInputSchema = z.strictObject({
  decision_context_input: decisionEvidenceInputSchema,
  planned_at: z.iso.datetime(),
  freshness_policy: z.strictObject({
    maximum_context_age_hours: z.number().int().positive(),
    maximum_knowledge_age_hours: z.number().int().positive(),
  }),
});

export interface ClosedLoopCandidateProposal {
  readonly candidates: readonly GovernedExperimentBlueprint[];
  readonly assessments: readonly ExperimentCandidateAssessmentV1[];
}

export interface ReadOnlyClosedLoopDependencies {
  readonly buildDecisionContext?: (input: DecisionEvidenceInput) => Promise<DecisionEvidenceBundle>;
  readonly diagnose?: (
    bundle: DecisionEvidenceBundle,
  ) => DecisionEvidenceGrowthDiagnosis | Promise<DecisionEvidenceGrowthDiagnosis>;
  readonly proposeCandidates: (input: {
    readonly decision_context: DecisionEvidenceBundle;
    readonly diagnosis: DecisionEvidenceGrowthDiagnosis;
  }) => ClosedLoopCandidateProposal | Promise<ClosedLoopCandidateProposal>;
  readonly persistDraft?: (
    experiment: DeepReadonly<ExperimentRecord>,
  ) => Promise<DeepReadonly<ExperimentRecord>>;
}

export interface ReadOnlyClosedLoopResult {
  readonly schema_version: typeof READ_ONLY_CLOSED_LOOP_SCHEMA_VERSION;
  readonly status: "DRAFT_PERSISTED" | "BLOCKED";
  readonly tenant_id: string;
  readonly business_id: string;
  readonly decision_evidence_bundle_hash: string;
  readonly diagnosis_hash: string;
  readonly planner_plan_hash: string;
  readonly ledger_experiment_id: string | null;
  readonly ledger_definition_hash: string | null;
  readonly blocked_reason_codes: readonly string[];
  readonly draft_only: true;
  readonly advisory_only: true;
  readonly action_authorized: false;
  readonly spend_authorized: false;
  readonly publish_authorized: false;
  readonly campaign_changes_authorized: false;
  readonly lesson_promotion_authorized: false;
  readonly result_hash: string;
}

function assertPinnedChain(
  bundle: DecisionEvidenceBundle,
  diagnosis: DecisionEvidenceGrowthDiagnosis,
  experiment: DeepReadonly<ExperimentRecord>,
) {
  if (
    diagnosis.evidence_pins.decision_evidence_bundle_hash !== bundle.provenance.bundle_hash ||
    experiment.tenant_id !== bundle.tenant_id ||
    experiment.business_id !== bundle.business_id ||
    experiment.context_pins.product_context_hash !== bundle.product.product_context_hash ||
    experiment.context_pins.product_memory_snapshot_hash !==
      bundle.product.product_memory_snapshot_hash ||
    experiment.context_pins.measurement_snapshot_hash !== bundle.measurement.snapshot_hash ||
    experiment.context_pins.professional_release_hash !== bundle.professional.release_hash ||
    experiment.context_pins.route_plan_hash !== bundle.professional.route_plan_hash ||
    experiment.context_pins.diagnosis_hash !== diagnosis.diagnosis.diagnosis_hash
  ) {
    throw new Error("Closed-loop evidence pins diverged before Ledger persistence.");
  }
}

function finalize(
  body: Omit<ReadOnlyClosedLoopResult, "result_hash">,
): DeepReadonly<ReadOnlyClosedLoopResult> {
  return deepFreeze({ ...body, result_hash: sha256Canonical(body) });
}

export function createReadOnlyClosedLoopOrchestrator(dependencies: ReadOnlyClosedLoopDependencies) {
  const buildContext = dependencies.buildDecisionContext ?? buildDecisionEvidenceBundle;
  const diagnose = dependencies.diagnose ?? projectDecisionEvidenceBundleForGrowthDiagnosis;
  const persistDraft = dependencies.persistDraft ?? persistExperimentLedgerExperiment;

  return Object.freeze({
    async run(rawInput: unknown): Promise<DeepReadonly<ReadOnlyClosedLoopResult>> {
      const input = closedLoopInputSchema.parse(rawInput);
      const requestedUses = new Set(input.decision_context_input.requestedUses);
      if (!requestedUses.has("EXPERIMENT_ANALYSIS") || !requestedUses.has("GROWTH_DIAGNOSIS")) {
        throw new Error(
          "Closed-loop planning requires EXPERIMENT_ANALYSIS and GROWTH_DIAGNOSIS eligibility checks.",
        );
      }

      const bundle = await buildContext(input.decision_context_input);
      const diagnosis = await diagnose(bundle);
      if (
        diagnosis.evidence_pins.decision_evidence_bundle_hash !== bundle.provenance.bundle_hash ||
        diagnosis.evidence_pins.tenant_id !== bundle.tenant_id ||
        diagnosis.evidence_pins.business_id !== bundle.business_id
      ) {
        throw new Error("Closed-loop diagnosis does not match the authenticated Decision Context.");
      }
      const proposal = await dependencies.proposeCandidates({
        decision_context: bundle,
        diagnosis,
      });
      const plan = createExperimentPlanV1({
        planner_input: {
          decision_context: bundle,
          diagnosis,
          candidates: proposal.candidates,
          planned_at: input.planned_at,
          freshness_policy: input.freshness_policy,
        },
        assessments: proposal.assessments,
      });

      const common = {
        schema_version: READ_ONLY_CLOSED_LOOP_SCHEMA_VERSION,
        tenant_id: bundle.tenant_id,
        business_id: bundle.business_id,
        decision_evidence_bundle_hash: bundle.provenance.bundle_hash,
        diagnosis_hash: diagnosis.diagnosis.diagnosis_hash,
        planner_plan_hash: plan.plan_hash,
        draft_only: true as const,
        advisory_only: true as const,
        action_authorized: false as const,
        spend_authorized: false as const,
        publish_authorized: false as const,
        campaign_changes_authorized: false as const,
        lesson_promotion_authorized: false as const,
      };

      if (plan.status === "BLOCKED" || plan.selected_plan?.status !== "DRAFT_READY_FOR_REVIEW") {
        return finalize({
          ...common,
          status: "BLOCKED",
          ledger_experiment_id: null,
          ledger_definition_hash: null,
          blocked_reason_codes: plan.blocked_reason_codes,
        });
      }

      const experiment = createExperiment(
        experimentDefinitionSchema.parse(plan.selected_plan.ledger_draft),
      );
      if (!verifyExperimentRecord(experiment) || experiment.state !== "DRAFT") {
        throw new Error("Closed-loop Ledger draft failed immutable contract verification.");
      }
      assertPinnedChain(bundle, diagnosis, experiment);
      const persisted = await persistDraft(experiment);
      if (
        !isDeepFrozen(persisted) ||
        !verifyExperimentRecord(persisted) ||
        persisted.state !== "DRAFT" ||
        persisted.experiment_id !== experiment.experiment_id ||
        persisted.definition_hash !== experiment.definition_hash
      ) {
        throw new Error("Closed-loop persistence receipt does not match the immutable DRAFT.");
      }

      return finalize({
        ...common,
        status: "DRAFT_PERSISTED",
        ledger_experiment_id: persisted.experiment_id,
        ledger_definition_hash: persisted.definition_hash,
        blocked_reason_codes: [],
      });
    },
  });
}
