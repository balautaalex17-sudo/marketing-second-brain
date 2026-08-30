import {
  lessonCandidateSchema,
  lessonStateValues,
  type ExperimentAnalysis,
  type ExperimentRecord,
  type LessonCandidate,
  type LessonState,
} from "./contracts";
import { verifyExperimentAnalysis } from "./analysis";
import { verifyExperimentRecord } from "./experiment";
import { deepFreeze, isDeepFrozen, type DeepReadonly } from "./immutable";

const allowedLessonTransitions: Readonly<Record<LessonState, readonly LessonState[]>> = {
  OBSERVATION: ["LOCAL_LESSON_CANDIDATE"],
  LOCAL_LESSON_CANDIDATE: ["REVIEWED_LOCAL_LESSON"],
  REVIEWED_LOCAL_LESSON: ["REPLICATED_LOCAL_LESSON"],
  REPLICATED_LOCAL_LESSON: [],
};

export interface LocalLessonEvidenceRecord {
  readonly experiment: DeepReadonly<ExperimentRecord>;
  readonly analysis: DeepReadonly<ExperimentAnalysis>;
}

export interface PromoteLessonInput {
  readonly to_state: string;
  readonly occurred_at: string;
  readonly reviewer_id?: string;
  readonly reason: string;
  readonly evidence_records: readonly LocalLessonEvidenceRecord[];
}

function verifiedLocalEvidence(
  candidate: DeepReadonly<LessonCandidate>,
  records: readonly LocalLessonEvidenceRecord[],
): readonly LocalLessonEvidenceRecord[] {
  if (records.length === 0) throw new Error("Lesson promotion requires local evidence records.");
  for (const { experiment, analysis } of records) {
    if (
      !isDeepFrozen(experiment) ||
      !isDeepFrozen(analysis) ||
      !verifyExperimentRecord(experiment) ||
      !verifyExperimentAnalysis(analysis)
    ) {
      throw new Error("Lesson promotion evidence must be immutable and hash-valid.");
    }
    if (
      experiment.tenant_id !== candidate.tenant_id ||
      experiment.business_id !== candidate.business_id ||
      analysis.experiment_id !== experiment.experiment_id ||
      analysis.analysis_validity !== "VALID" ||
      !analysis.lesson_candidate ||
      analysis.lesson_candidate.tenant_id !== candidate.tenant_id ||
      analysis.lesson_candidate.business_id !== candidate.business_id ||
      (candidate.analysis_ids.includes(analysis.analysis_id) &&
        analysis.lesson_candidate.lesson_candidate_id !== candidate.lesson_candidate_id) ||
      analysis.lesson_candidate.statement !== candidate.statement ||
      analysis.lesson_candidate.causal_status !== candidate.causal_status ||
      JSON.stringify(analysis.lesson_candidate.applicable_conditions) !==
        JSON.stringify(candidate.applicable_conditions) ||
      JSON.stringify(analysis.lesson_candidate.excluded_conditions) !==
        JSON.stringify(candidate.excluded_conditions)
    ) {
      throw new Error("Lesson promotion evidence is not a comparable local result.");
    }
  }
  return records;
}

export function promoteLessonCandidate(
  candidate: DeepReadonly<LessonCandidate>,
  input: PromoteLessonInput,
): DeepReadonly<LessonCandidate> {
  if (!isDeepFrozen(candidate) || !lessonCandidateSchema.safeParse(candidate).success) {
    throw new Error("Lesson candidate must be immutable.");
  }
  const toState = lessonStateValues.find((state) => state === input.to_state);
  if (!toState) {
    throw new Error("Industry and global lesson promotion are outside Experiment Ledger v0.");
  }
  if (!allowedLessonTransitions[candidate.state].includes(toState)) {
    throw new Error(`Invalid lesson transition: ${candidate.state} -> ${toState}.`);
  }
  if (
    (toState === "REVIEWED_LOCAL_LESSON" || toState === "REPLICATED_LOCAL_LESSON") &&
    !input.reviewer_id
  ) {
    throw new Error(`${toState} requires a human reviewer.`);
  }
  if (
    toState === "REVIEWED_LOCAL_LESSON" &&
    ["INVALID_MEASUREMENT", "INSUFFICIENT_SAMPLE", "CAUSAL_NOT_ESTABLISHED"].includes(
      candidate.causal_status,
    )
  ) {
    throw new Error("The evidence status cannot support a reviewed local lesson.");
  }

  const evidence = verifiedLocalEvidence(candidate, input.evidence_records);
  if (
    evidence.some(
      ({ analysis }) => Date.parse(analysis.analyzed_at) > Date.parse(input.occurred_at),
    )
  ) {
    throw new Error("Lesson evidence cannot postdate the promotion.");
  }
  const experimentIds = [...new Set(evidence.map(({ experiment }) => experiment.experiment_id))];
  const analysisIds = [...new Set(evidence.map(({ analysis }) => analysis.analysis_id))];
  if (
    candidate.experiment_ids.some((experimentId) => !experimentIds.includes(experimentId)) ||
    candidate.analysis_ids.some((analysisId) => !analysisIds.includes(analysisId))
  ) {
    throw new Error("Lesson promotion must preserve all prior evidence references.");
  }
  if (Date.parse(input.occurred_at) < Date.parse(candidate.updated_at)) {
    throw new Error("Lesson promotions must be chronological.");
  }
  if (toState === "REPLICATED_LOCAL_LESSON") {
    if (experimentIds.length < 2 || analysisIds.length < 2) {
      throw new Error(
        "A replicated local lesson requires at least two distinct local experiments.",
      );
    }
  }

  const promoted = lessonCandidateSchema.parse({
    ...candidate,
    state: toState,
    experiment_ids: experimentIds,
    analysis_ids: analysisIds,
    reviewed_by: input.reviewer_id ?? candidate.reviewed_by,
    review_reason: input.reason,
    updated_at: input.occurred_at,
  });
  return deepFreeze(promoted);
}
