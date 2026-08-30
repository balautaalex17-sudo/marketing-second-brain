import { sha256Canonical } from "../../measurement/snapshot";

import {
  experimentLedgerPolicyVersion,
  experimentStateTransitions,
  experimentTransitionSchema,
  lessonCandidateSchema,
  type ExperimentAnalysis,
  type ExperimentRecord,
  type ExperimentResult,
  type ExperimentState,
  type ExperimentTransition,
  type LessonCandidate,
} from "./contracts";
import { verifyExperimentAnalysis, verifyExperimentAnalysisFor } from "./analysis";
import { verifyExperimentRecord, verifyExperimentResult } from "./experiment";
import { deepFreeze, isDeepFrozen, type DeepReadonly } from "./immutable";

export interface TransitionExperimentInput {
  readonly transition_id: string;
  readonly to_state: ExperimentState;
  readonly occurred_at: string;
  readonly actor_id: string;
  readonly reason: string;
  readonly evidence?: {
    readonly approval_id?: string;
    readonly stop_condition_id?: string;
    readonly result_id?: string;
    readonly analysis_id?: string;
    readonly lesson_candidate_id?: string;
  };
  readonly linked_records?: {
    readonly result?: DeepReadonly<ExperimentResult>;
    readonly analysis?: DeepReadonly<ExperimentAnalysis>;
    readonly lesson_candidate?: DeepReadonly<LessonCandidate>;
  };
}

function requireTransitionEvidence(
  experiment: DeepReadonly<ExperimentRecord>,
  toState: ExperimentState,
  evidence: ExperimentTransition["evidence"],
  linkedRecords: TransitionExperimentInput["linked_records"],
  occurredAt: string,
): void {
  if (toState === "APPROVED" && !evidence.approval_id) {
    throw new Error("APPROVED requires an approval reference.");
  }
  if (toState === "STOPPED") {
    if (!evidence.stop_condition_id) {
      throw new Error("STOPPED requires a pre-registered stop condition reference.");
    }
    if (
      !experiment.stop_conditions.some(
        (condition) => condition.stop_condition_id === evidence.stop_condition_id,
      )
    ) {
      throw new Error("STOPPED references an unknown stop condition.");
    }
  }
  if (toState === "ANALYZED") {
    if (!evidence.result_id || !evidence.analysis_id) {
      throw new Error("ANALYZED requires result and analysis references.");
    }
    const result = linkedRecords?.result;
    const analysis = linkedRecords?.analysis;
    if (
      !result ||
      !analysis ||
      !isDeepFrozen(result) ||
      !isDeepFrozen(analysis) ||
      !verifyExperimentResult(result) ||
      !verifyExperimentAnalysisFor(experiment, result, analysis)
    ) {
      throw new Error("ANALYZED requires immutable, hash-valid result and analysis records.");
    }
    if (
      result.result_id !== evidence.result_id ||
      result.experiment_id !== experiment.experiment_id ||
      analysis.analysis_id !== evidence.analysis_id ||
      analysis.experiment_id !== experiment.experiment_id ||
      analysis.result_id !== result.result_id
    ) {
      throw new Error("ANALYZED evidence records do not match the experiment and references.");
    }
    if (
      Date.parse(result.submitted_at) > Date.parse(occurredAt) ||
      Date.parse(analysis.analyzed_at) > Date.parse(occurredAt)
    ) {
      throw new Error("ANALYZED evidence cannot postdate the transition.");
    }
  }
  if (toState === "LESSON_CANDIDATE") {
    if (!evidence.lesson_candidate_id) {
      throw new Error("LESSON_CANDIDATE requires a lesson candidate reference.");
    }
    const analysis = linkedRecords?.analysis;
    const candidate = linkedRecords?.lesson_candidate;
    const parsedCandidate = lessonCandidateSchema.safeParse(candidate);
    if (
      !analysis ||
      !candidate ||
      !isDeepFrozen(analysis) ||
      !isDeepFrozen(candidate) ||
      !verifyExperimentAnalysis(analysis) ||
      !parsedCandidate.success
    ) {
      throw new Error("LESSON_CANDIDATE requires immutable, valid analysis and lesson records.");
    }
    const analyzedEvidence = experiment.state_history.at(-1)?.evidence;
    if (
      analysis.analysis_id !== analyzedEvidence?.analysis_id ||
      analysis.analysis_hash !== analyzedEvidence?.analysis_hash ||
      analysis.experiment_id !== experiment.experiment_id ||
      candidate.lesson_candidate_id !== evidence.lesson_candidate_id ||
      candidate.state !== "OBSERVATION" ||
      !analysis.lesson_candidate ||
      sha256Canonical(analysis.lesson_candidate) !== sha256Canonical(candidate)
    ) {
      throw new Error("LESSON_CANDIDATE evidence does not match the analyzed experiment.");
    }
    if (
      Date.parse(analysis.analyzed_at) > Date.parse(occurredAt) ||
      Date.parse(candidate.updated_at) > Date.parse(occurredAt)
    ) {
      throw new Error("LESSON_CANDIDATE evidence cannot postdate the transition.");
    }
  }
}

function evidenceHashes(
  toState: ExperimentState,
  linkedRecords: TransitionExperimentInput["linked_records"],
): Partial<ExperimentTransition["evidence"]> {
  if (toState === "ANALYZED") {
    return {
      result_hash: linkedRecords?.result?.result_hash,
      analysis_hash: linkedRecords?.analysis?.analysis_hash,
    };
  }
  if (toState === "LESSON_CANDIDATE") {
    return {
      analysis_id: linkedRecords?.analysis?.analysis_id,
      analysis_hash: linkedRecords?.analysis?.analysis_hash,
      lesson_candidate_hash: linkedRecords?.lesson_candidate
        ? sha256Canonical(linkedRecords.lesson_candidate)
        : undefined,
    };
  }
  return {};
}

export function allowedTransitionsFrom(state: ExperimentState): readonly ExperimentState[] {
  return experimentStateTransitions[state];
}

export function transitionExperiment(
  experiment: DeepReadonly<ExperimentRecord>,
  input: TransitionExperimentInput,
): DeepReadonly<ExperimentRecord> {
  if (!Object.isFrozen(experiment)) {
    throw new Error("Experiment must be an immutable ledger record.");
  }
  if (!verifyExperimentRecord(experiment)) {
    throw new Error("Experiment definition hash verification failed.");
  }
  if (
    experiment.state_history.some((transition) => transition.transition_id === input.transition_id)
  ) {
    throw new Error("Duplicate transition ID is not allowed.");
  }
  if (
    !(experimentStateTransitions[experiment.state] as readonly ExperimentState[]).includes(
      input.to_state,
    )
  ) {
    throw new Error(`Invalid experiment transition: ${experiment.state} -> ${input.to_state}.`);
  }

  const previousAt = experiment.state_history.at(-1)?.occurred_at ?? experiment.created_at;
  if (Date.parse(input.occurred_at) < Date.parse(previousAt)) {
    throw new Error("Experiment transitions must be chronological.");
  }

  const transitionWithoutHashes = experimentTransitionSchema.parse({
    transition_id: input.transition_id,
    experiment_id: experiment.experiment_id,
    from_state: experiment.state,
    to_state: input.to_state,
    occurred_at: input.occurred_at,
    actor_id: input.actor_id,
    reason: input.reason,
    evidence: input.evidence ?? {},
    policy_version: experimentLedgerPolicyVersion,
  });
  requireTransitionEvidence(
    experiment,
    input.to_state,
    transitionWithoutHashes.evidence,
    input.linked_records,
    input.occurred_at,
  );
  const transition = experimentTransitionSchema.parse({
    ...transitionWithoutHashes,
    evidence: {
      ...transitionWithoutHashes.evidence,
      ...evidenceHashes(input.to_state, input.linked_records),
    },
  });

  return deepFreeze({
    ...experiment,
    state: input.to_state,
    state_history: [...experiment.state_history, transition],
  });
}
