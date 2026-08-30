import "server-only";

import { z } from "zod";

import {
  experimentDefinitionSchema,
  type ExperimentAnalysis,
  type ExperimentRecord,
  type ExperimentResult,
  type ExperimentState,
  type ExperimentTransition,
  type LessonCandidate,
  type LessonState,
} from "./contracts";
import type { DeepReadonly } from "./immutable";

type ExperimentLedgerRpcName =
  | "create_experiment_ledger_experiment"
  | "transition_experiment_ledger_experiment"
  | "record_experiment_ledger_result_and_analysis"
  | "promote_experiment_ledger_lesson";

interface ExperimentLedgerDatabaseError {
  readonly code?: string;
  readonly message: string;
}

interface ExperimentLedgerDatabaseResult {
  readonly data: unknown;
  readonly error: ExperimentLedgerDatabaseError | null;
}

export interface ExperimentLedgerRpcClient {
  rpc(
    functionName: ExperimentLedgerRpcName,
    args: Readonly<Record<string, unknown>>,
  ): PromiseLike<ExperimentLedgerDatabaseResult>;
}

export class ExperimentLedgerPersistenceError extends Error {
  readonly code:
    | "ACCESS_DENIED"
    | "CONTRACT_INVALID"
    | "CONCURRENT_MODIFICATION"
    | "IDEMPOTENCY_CONFLICT"
    | "DATABASE_UNAVAILABLE";

  constructor(code: ExperimentLedgerPersistenceError["code"], message: string) {
    super(message);
    this.name = "ExperimentLedgerPersistenceError";
    this.code = code;
  }
}

export interface PersistTransitionInput {
  readonly expectedFromState: ExperimentState;
  readonly transition: ExperimentTransition;
}

export interface PersistResultAnalysisInput {
  readonly result: DeepReadonly<ExperimentResult>;
  readonly analysis: DeepReadonly<ExperimentAnalysis>;
  readonly lessonCandidate: DeepReadonly<LessonCandidate> | null;
  readonly lessonCandidateHash: string | null;
}

export interface PersistLessonTransitionInput {
  readonly transitionId: string;
  readonly lessonId: string;
  readonly expectedFromState: LessonState;
  readonly toState: LessonState;
  readonly occurredAt: string;
  readonly reason: string;
  readonly evidenceExperimentIds: readonly string[];
  readonly evidenceAnalysisIds: readonly string[];
}

const uuidSchema = z.string().uuid();
const resultReceiptSchema = z.object({
  result_id: z.string().uuid(),
  analysis_id: z.string().uuid(),
  lesson_candidate_id: z.string().uuid().nullable(),
  idempotent_replay: z.boolean(),
});

export interface ExperimentLedgerResultReceipt {
  readonly resultId: string;
  readonly analysisId: string;
  readonly lessonCandidateId: string | null;
  readonly idempotentReplay: boolean;
}

function persistenceFailure(
  error: ExperimentLedgerDatabaseError,
): ExperimentLedgerPersistenceError {
  if (error.code === "42501") {
    return new ExperimentLedgerPersistenceError(
      "ACCESS_DENIED",
      "Your business role does not allow this Experiment Ledger operation.",
    );
  }
  if (error.code === "22023") {
    return new ExperimentLedgerPersistenceError(
      "CONTRACT_INVALID",
      "The Experiment Ledger record violates its immutable contract.",
    );
  }
  if (error.code === "40001") {
    return new ExperimentLedgerPersistenceError(
      "CONCURRENT_MODIFICATION",
      "The Experiment Ledger state changed. Reload it before retrying.",
    );
  }
  if (error.code === "23505") {
    return new ExperimentLedgerPersistenceError(
      "IDEMPOTENCY_CONFLICT",
      "An Experiment Ledger identifier or submission key was reused with different content.",
    );
  }
  return new ExperimentLedgerPersistenceError(
    "DATABASE_UNAVAILABLE",
    "The Experiment Ledger database operation could not be completed.",
  );
}

async function callRpc(
  client: ExperimentLedgerRpcClient,
  functionName: ExperimentLedgerRpcName,
  args: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const result = await client.rpc(functionName, args);
  if (result.error) throw persistenceFailure(result.error);
  return result.data;
}

function definitionFromRecord(
  experiment: DeepReadonly<ExperimentRecord>,
): z.infer<typeof experimentDefinitionSchema> {
  const definition = Object.fromEntries(
    Object.entries(experiment).filter(
      ([key]) => !["state", "definition_hash", "state_history"].includes(key),
    ),
  );
  return experimentDefinitionSchema.parse(definition);
}

export function createExperimentLedgerRepository(client: ExperimentLedgerRpcClient) {
  return {
    async createExperiment(experiment: DeepReadonly<ExperimentRecord>): Promise<string> {
      return uuidSchema.parse(
        await callRpc(client, "create_experiment_ledger_experiment", {
          p_definition: definitionFromRecord(experiment),
          p_definition_hash: experiment.definition_hash,
        }),
      );
    },

    async transitionExperiment(input: PersistTransitionInput): Promise<string> {
      return uuidSchema.parse(
        await callRpc(client, "transition_experiment_ledger_experiment", {
          p_transition_id: input.transition.transition_id,
          p_experiment_id: input.transition.experiment_id,
          p_expected_from_state: input.expectedFromState,
          p_to_state: input.transition.to_state,
          p_occurred_at: input.transition.occurred_at,
          p_reason: input.transition.reason,
          p_evidence: input.transition.evidence,
        }),
      );
    },

    async recordResultAndAnalysis(
      input: PersistResultAnalysisInput,
    ): Promise<ExperimentLedgerResultReceipt> {
      const receipt = resultReceiptSchema.parse(
        await callRpc(client, "record_experiment_ledger_result_and_analysis", {
          p_result: input.result,
          p_result_hash: input.result.result_hash,
          p_analysis: input.analysis,
          p_analysis_hash: input.analysis.analysis_hash,
          p_lesson_candidate: input.lessonCandidate,
          p_lesson_candidate_hash: input.lessonCandidateHash,
        }),
      );
      return {
        resultId: receipt.result_id,
        analysisId: receipt.analysis_id,
        lessonCandidateId: receipt.lesson_candidate_id,
        idempotentReplay: receipt.idempotent_replay,
      };
    },

    async promoteLesson(input: PersistLessonTransitionInput): Promise<string> {
      return uuidSchema.parse(
        await callRpc(client, "promote_experiment_ledger_lesson", {
          p_transition_id: input.transitionId,
          p_lesson_id: input.lessonId,
          p_expected_from_state: input.expectedFromState,
          p_to_state: input.toState,
          p_occurred_at: input.occurredAt,
          p_reason: input.reason,
          p_evidence_experiment_ids: input.evidenceExperimentIds,
          p_evidence_analysis_ids: input.evidenceAnalysisIds,
        }),
      );
    },
  };
}

export type ExperimentLedgerRepository = ReturnType<typeof createExperimentLedgerRepository>;
