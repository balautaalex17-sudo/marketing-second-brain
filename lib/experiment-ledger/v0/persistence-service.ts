import "server-only";

import { z } from "zod";

import { requireUser } from "@/lib/auth/require-user";
import { sha256Canonical } from "@/lib/measurement/snapshot";
import {
  boundedOperationalDuration,
  asBestEffortOperationalReporter,
  operationalErrorCode,
  projectLedgerTransitionStarted,
  projectLedgerTransitionStatus,
  reportOperationally,
  type OperationalReporter,
} from "@/lib/observability";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  analyzeExperiment,
  type AnalyzeExperimentInput,
  verifyExperimentAnalysisFor,
} from "./analysis";
import {
  experimentLedgerSchemaVersion,
  type ExperimentAnalysis,
  type ExperimentRecord,
  type ExperimentResult,
  type ExperimentResultInput,
  type LessonCandidate,
} from "./contracts";
import {
  submitExperimentResult,
  verifyExperimentRecord,
  verifyExperimentResult,
} from "./experiment";
import type { DeepReadonly } from "./immutable";
import {
  promoteLessonCandidate,
  type LocalLessonEvidenceRecord,
  type PromoteLessonInput,
} from "./lessons";
import {
  createExperimentLedgerRepository,
  ExperimentLedgerPersistenceError,
  type ExperimentLedgerRepository,
  type ExperimentLedgerResultReceipt,
  type ExperimentLedgerRpcClient,
} from "./repository";
import { transitionExperiment, type TransitionExperimentInput } from "./state-machine";

const actorIdSchema = z.string().uuid();

export type PersistExperimentTransitionInput = Omit<TransitionExperimentInput, "actor_id">;

export interface PersistExperimentEvidenceInput {
  readonly result: ExperimentResultInput;
  readonly analysis: AnalyzeExperimentInput;
}

export type PersistLessonPromotionInput = Omit<PromoteLessonInput, "reviewer_id"> & {
  readonly transition_id: string;
};

export interface PersistedExperimentEvidence {
  readonly result: DeepReadonly<ExperimentResult>;
  readonly analysis: DeepReadonly<ExperimentAnalysis>;
  readonly lessonCandidate: DeepReadonly<LessonCandidate> | null;
  readonly receipt: ExperimentLedgerResultReceipt;
}

export interface ExperimentLedgerServiceDependencies {
  readonly operationalReporter?: OperationalReporter;
  readonly clockMs?: () => number;
}

function persistenceMismatch(message: string): never {
  throw new ExperimentLedgerPersistenceError("DATABASE_UNAVAILABLE", message);
}

export function createExperimentLedgerService(
  repository: ExperimentLedgerRepository,
  authenticatedActorId: string,
  dependencies: ExperimentLedgerServiceDependencies = {},
) {
  const actorId = actorIdSchema.parse(authenticatedActorId);
  const reporter = asBestEffortOperationalReporter(dependencies.operationalReporter);
  const clockMs = dependencies.clockMs ?? Date.now;

  function reportContext(experiment: DeepReadonly<ExperimentRecord>) {
    return {
      correlationReference: `experiment-ledger:${experiment.experiment_id}`,
      scope: { tenantId: experiment.tenant_id, businessId: experiment.business_id },
      versionRefs: [experimentLedgerSchemaVersion],
      artifactHashes: [
        experiment.definition_hash,
        experiment.context_pins.product_context_hash,
        experiment.context_pins.product_memory_snapshot_hash,
        experiment.context_pins.professional_release_hash,
        experiment.context_pins.route_plan_hash,
        experiment.context_pins.measurement_snapshot_hash,
        experiment.context_pins.diagnosis_hash,
      ],
      qualityReferenceIds: experiment.context_pins.quality_assessment_ids,
    } as const;
  }

  return {
    async persistExperiment(experiment: DeepReadonly<ExperimentRecord>) {
      if (
        !verifyExperimentRecord(experiment) ||
        experiment.state !== "DRAFT" ||
        experiment.state_history.length !== 0
      ) {
        throw new Error("Only an immutable, hash-valid DRAFT definition can be persisted.");
      }
      const persistedId = await repository.createExperiment(experiment);
      if (persistedId !== experiment.experiment_id) {
        persistenceMismatch("The database returned a different experiment identifier.");
      }
      return experiment;
    },

    async transitionExperiment(
      experiment: DeepReadonly<ExperimentRecord>,
      input: PersistExperimentTransitionInput,
    ) {
      const startedAtMs = clockMs();
      const context = reportContext(experiment);
      await reportOperationally(reporter, () => ({
        ...context,
        stage: "TRANSITION",
        signal: projectLedgerTransitionStarted({
          fromState: experiment.state,
          toState: input.to_state,
        }),
      }));
      try {
        const nextExperiment = transitionExperiment(experiment, {
          ...input,
          actor_id: actorId,
        });
        const transition = nextExperiment.state_history.at(-1);
        if (!transition) throw new Error("The transition did not produce immutable history.");
        const persistedId = await repository.transitionExperiment({
          expectedFromState: experiment.state,
          transition,
        });
        if (persistedId !== transition.transition_id) {
          persistenceMismatch("The database returned a different transition identifier.");
        }
        await reportOperationally(reporter, () => ({
          ...context,
          stage: "TERMINAL",
          signal: projectLedgerTransitionStatus({
            fromState: experiment.state,
            toState: input.to_state,
            applied: true,
            durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
          }),
        }));
        return nextExperiment;
      } catch (error) {
        await reportOperationally(reporter, () => ({
          ...context,
          stage: "TERMINAL",
          signal: projectLedgerTransitionStatus({
            fromState: experiment.state,
            toState: input.to_state,
            applied: false,
            durationMs: boundedOperationalDuration(startedAtMs, clockMs()),
            rejectionCode: operationalErrorCode(error, "LEDGER_TRANSITION_REJECTED"),
          }),
        }));
        throw error;
      }
    },

    async recordResultAndAnalysis(
      experiment: DeepReadonly<ExperimentRecord>,
      input: PersistExperimentEvidenceInput,
    ): Promise<PersistedExperimentEvidence> {
      const result = submitExperimentResult(experiment, input.result);
      const analysis = analyzeExperiment(experiment, result, input.analysis);
      if (
        !verifyExperimentResult(result) ||
        !verifyExperimentAnalysisFor(experiment, result, analysis) ||
        analysis.next_decision.advisory_only !== true ||
        analysis.next_decision.action_authorized !== false ||
        analysis.commercial_effect.causal_commercial_effect_claimed !== false
      ) {
        throw new Error("Result or analysis integrity verification failed before persistence.");
      }
      const lessonCandidate = analysis.lesson_candidate;
      const receipt = await repository.recordResultAndAnalysis({
        result,
        analysis,
        lessonCandidate,
        lessonCandidateHash: lessonCandidate ? sha256Canonical(lessonCandidate) : null,
      });
      if (
        receipt.resultId !== result.result_id ||
        receipt.analysisId !== analysis.analysis_id ||
        receipt.lessonCandidateId !== (lessonCandidate?.lesson_candidate_id ?? null)
      ) {
        persistenceMismatch("The database evidence receipt does not match the submitted records.");
      }
      return { result, analysis, lessonCandidate, receipt };
    },

    async promoteLesson(
      candidate: DeepReadonly<LessonCandidate>,
      input: PersistLessonPromotionInput,
    ) {
      const transitionId = z.string().uuid().parse(input.transition_id);
      const promotion: PromoteLessonInput = {
        to_state: input.to_state,
        occurred_at: input.occurred_at,
        reason: input.reason,
        evidence_records: input.evidence_records,
        ...(["REVIEWED_LOCAL_LESSON", "REPLICATED_LOCAL_LESSON"].includes(input.to_state)
          ? { reviewer_id: actorId }
          : {}),
      };
      const promoted = promoteLessonCandidate(candidate, promotion);
      const persistedId = await repository.promoteLesson({
        transitionId,
        lessonId: candidate.lesson_candidate_id,
        expectedFromState: candidate.state,
        toState: promoted.state,
        occurredAt: input.occurred_at,
        reason: input.reason,
        evidenceExperimentIds: promoted.experiment_ids,
        evidenceAnalysisIds: promoted.analysis_ids,
      });
      if (persistedId !== transitionId) {
        persistenceMismatch("The database returned a different lesson transition identifier.");
      }
      return promoted;
    },
  };
}

async function productionService() {
  const user = await requireUser();
  const client = (await createSupabaseServerClient()) as unknown as ExperimentLedgerRpcClient;
  return createExperimentLedgerService(createExperimentLedgerRepository(client), user.id);
}

/**
 * These authenticated server functions only persist the offline contract. They
 * do not launch providers, authorize spend, or promote a lesson beyond v0's
 * business-local ladder.
 */
export async function persistExperimentLedgerExperiment(
  experiment: DeepReadonly<ExperimentRecord>,
) {
  return (await productionService()).persistExperiment(experiment);
}

export async function transitionPersistedExperiment(
  experiment: DeepReadonly<ExperimentRecord>,
  input: PersistExperimentTransitionInput,
) {
  return (await productionService()).transitionExperiment(experiment, input);
}

export async function recordPersistedExperimentEvidence(
  experiment: DeepReadonly<ExperimentRecord>,
  input: PersistExperimentEvidenceInput,
) {
  return (await productionService()).recordResultAndAnalysis(experiment, input);
}

export async function promotePersistedExperimentLesson(
  candidate: DeepReadonly<LessonCandidate>,
  input: PersistLessonPromotionInput,
) {
  return (await productionService()).promoteLesson(candidate, input);
}

export type { LocalLessonEvidenceRecord };
