import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { requireUser, createSupabaseServerClient } = vi.hoisted(() => ({
  requireUser: vi.fn(),
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/lib/auth/require-user", () => ({ requireUser }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient }));

import { createExperiment } from "@/lib/experiment-ledger/v0/experiment";
import {
  completedSyntheticExperiment,
  syntheticExperimentDefinition,
  syntheticIds,
  syntheticResultInput,
} from "@/lib/experiment-ledger/v0/fixtures";
import {
  createExperimentLedgerService,
  persistExperimentLedgerExperiment,
} from "@/lib/experiment-ledger/v0/persistence-service";
import {
  createExperimentLedgerRepository,
  ExperimentLedgerPersistenceError,
  type ExperimentLedgerRpcClient,
} from "@/lib/experiment-ledger/v0/repository";

const actorId = "71000000-0000-4000-8000-000000000001";
const transitionId = "71000000-0000-4000-8000-000000000002";
const lessonTransitionId = "71000000-0000-4000-8000-000000000003";

class MockLedgerClient implements ExperimentLedgerRpcClient {
  readonly calls: { name: string; args: Readonly<Record<string, unknown>> }[] = [];
  failure?: { code?: string; message: string };
  replay = false;

  async rpc(
    functionName: Parameters<ExperimentLedgerRpcClient["rpc"]>[0],
    args: Readonly<Record<string, unknown>>,
  ) {
    this.calls.push({ name: functionName, args });
    if (this.failure) return { data: null, error: this.failure };
    if (functionName === "create_experiment_ledger_experiment") {
      return {
        data: (args.p_definition as { experiment_id: string }).experiment_id,
        error: null,
      };
    }
    if (functionName === "transition_experiment_ledger_experiment") {
      return { data: args.p_transition_id, error: null };
    }
    if (functionName === "record_experiment_ledger_result_and_analysis") {
      const result = args.p_result as { result_id: string };
      const analysis = args.p_analysis as { analysis_id: string };
      const lesson = args.p_lesson_candidate as { lesson_candidate_id: string } | null;
      return {
        data: {
          result_id: result.result_id,
          analysis_id: analysis.analysis_id,
          lesson_candidate_id: lesson?.lesson_candidate_id ?? null,
          idempotent_replay: this.replay,
        },
        error: null,
      };
    }
    return { data: args.p_transition_id, error: null };
  }
}

function service(client = new MockLedgerClient()) {
  return {
    client,
    ledger: createExperimentLedgerService(createExperimentLedgerRepository(client), actorId),
  };
}

describe("Experiment Ledger authenticated persistence boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUser.mockResolvedValue({ id: actorId });
  });

  it("persists only the pure immutable definition through the narrow create RPC", async () => {
    const experiment = createExperiment(syntheticExperimentDefinition());
    const { client, ledger } = service();

    await expect(ledger.persistExperiment(experiment)).resolves.toBe(experiment);
    expect(client.calls).toHaveLength(1);
    expect(client.calls[0]).toMatchObject({
      name: "create_experiment_ledger_experiment",
      args: {
        p_definition_hash: experiment.definition_hash,
      },
    });
    expect(client.calls[0]?.args.p_definition).not.toHaveProperty("state");
    expect(client.calls[0]?.args.p_definition).not.toHaveProperty("state_history");
  });

  it("derives the actor and sends an optimistic expected state with each legal transition", async () => {
    const experiment = createExperiment(syntheticExperimentDefinition());
    const { client, ledger } = service();

    const next = await ledger.transitionExperiment(experiment, {
      transition_id: transitionId,
      to_state: "READY_FOR_REVIEW",
      occurred_at: "2026-08-30T09:00:00.000Z",
      reason: "Submit the immutable definition for review.",
    });

    expect(next.state).toBe("READY_FOR_REVIEW");
    expect(next.state_history.at(-1)?.actor_id).toBe(actorId);
    expect(client.calls.at(-1)).toMatchObject({
      name: "transition_experiment_ledger_experiment",
      args: {
        p_expected_from_state: "DRAFT",
        p_to_state: "READY_FOR_REVIEW",
        p_transition_id: transitionId,
      },
    });
    expect(client.calls.at(-1)?.args).not.toHaveProperty("p_actor_id");
  });

  it("rejects identity and authority fields injected into transition evidence", async () => {
    for (const [key, value] of [
      ["actor_id", actorId],
      ["reviewer_user_id", actorId],
      ["reviewed_by", actorId],
      ["action_authorized", true],
      ["spend_authorized", true],
    ] as const) {
      const experiment = createExperiment(syntheticExperimentDefinition());
      const { client, ledger } = service();

      await expect(
        ledger.transitionExperiment(experiment, {
          transition_id: transitionId,
          to_state: "READY_FOR_REVIEW",
          occurred_at: "2026-08-30T09:00:00.000Z",
          reason: "Reject an injected immutable evidence field.",
          evidence: { [key]: value },
        } as never),
      ).rejects.toBeDefined();
      expect(client.calls).toHaveLength(0);
    }
  });

  it("creates and records a hash-valid result, conservative analysis, and local observation atomically", async () => {
    const experiment = completedSyntheticExperiment();
    const { client, ledger } = service();

    const evidence = await ledger.recordResultAndAnalysis(experiment, {
      result: syntheticResultInput(),
      analysis: {
        analysis_id: syntheticIds.analysis_id,
        analyzed_at: "2026-09-17T00:00:00.000Z",
        lesson_candidate_id: syntheticIds.lesson_candidate_id,
        applicable_conditions: ["This business and the pinned onboarding context."],
        excluded_conditions: ["Other businesses and materially different onboarding flows."],
      },
    });

    expect(evidence.analysis.causal_effect_claimed).toBe(false);
    expect(evidence.analysis.next_decision).toMatchObject({
      advisory_only: true,
      action_authorized: false,
    });
    expect(evidence.lessonCandidate?.state).toBe("OBSERVATION");
    expect(client.calls.at(-1)).toMatchObject({
      name: "record_experiment_ledger_result_and_analysis",
      args: {
        p_result_hash: evidence.result.result_hash,
        p_analysis_hash: evidence.analysis.analysis_hash,
      },
    });
    expect(client.calls.at(-1)?.args.p_lesson_candidate_hash).toMatch(/^[a-f0-9]{64}$/u);
    const persistedJson = JSON.stringify({
      result: client.calls.at(-1)?.args.p_result,
      analysis: client.calls.at(-1)?.args.p_analysis,
      lesson: client.calls.at(-1)?.args.p_lesson_candidate,
    });
    expect(persistedJson).not.toMatch(/actor_id|reviewer_user_id|reviewed_by|spend_authorized/u);
    expect(client.calls.at(-1)?.args.p_analysis).toMatchObject({
      next_decision: { advisory_only: true, action_authorized: false },
    });
  });

  it("rejects identity and authority fields injected into result subobjects", async () => {
    const injections: ReadonlyArray<readonly [readonly string[], unknown]> = [
      [["reviewer_user_id"], actorId],
      [["context_pins", "actor_id"], actorId],
      [["primary_metric", "reviewed_by"], actorId],
      [["commercial_effect", "action_authorized"], true],
      [["early_stop", "spend_authorized"], true],
    ];

    for (const [path, value] of injections) {
      const experiment = completedSyntheticExperiment();
      const result = structuredClone(syntheticResultInput()) as Record<string, unknown>;
      let target = result;
      for (const segment of path.slice(0, -1)) {
        target = target[segment] as Record<string, unknown>;
      }
      target[path.at(-1) ?? ""] = value;
      const { client, ledger } = service();

      await expect(
        ledger.recordResultAndAnalysis(experiment, {
          result: result as never,
          analysis: {
            analysis_id: syntheticIds.analysis_id,
            analyzed_at: "2026-09-17T00:00:00.000Z",
            lesson_candidate_id: syntheticIds.lesson_candidate_id,
            applicable_conditions: ["This business and the pinned onboarding context."],
            excluded_conditions: ["Other businesses."],
          },
        }),
      ).rejects.toBeDefined();
      expect(client.calls).toHaveLength(0);
    }
  });

  it("keeps lesson promotion local and binds human review to the authenticated actor", async () => {
    const experiment = completedSyntheticExperiment();
    const { client, ledger } = service();
    const evidence = await ledger.recordResultAndAnalysis(experiment, {
      result: syntheticResultInput(),
      analysis: {
        analysis_id: syntheticIds.analysis_id,
        analyzed_at: "2026-09-17T00:00:00.000Z",
        lesson_candidate_id: syntheticIds.lesson_candidate_id,
        applicable_conditions: ["This business and the pinned onboarding context."],
        excluded_conditions: ["Other businesses and materially different onboarding flows."],
      },
    });
    const candidate = evidence.lessonCandidate;
    expect(candidate).not.toBeNull();
    if (!candidate) return;

    const localCandidate = await ledger.promoteLesson(candidate, {
      transition_id: lessonTransitionId,
      to_state: "LOCAL_LESSON_CANDIDATE",
      occurred_at: "2026-09-18T00:00:00.000Z",
      reason: "Retain this as a scoped candidate only.",
      evidence_records: [{ experiment, analysis: evidence.analysis }],
    });
    expect(localCandidate.state).toBe("LOCAL_LESSON_CANDIDATE");
    expect(localCandidate.reviewed_by).toBeUndefined();
    expect(client.calls.at(-1)?.args.p_expected_from_state).toBe("OBSERVATION");

    const reviewed = await ledger.promoteLesson(localCandidate, {
      transition_id: "71000000-0000-4000-8000-000000000004",
      to_state: "REVIEWED_LOCAL_LESSON",
      occurred_at: "2026-09-19T00:00:00.000Z",
      reason: "A human reviewed the same local evidence.",
      evidence_records: [{ experiment, analysis: evidence.analysis }],
    });
    expect(reviewed.state).toBe("REVIEWED_LOCAL_LESSON");
    expect(reviewed.reviewed_by).toBe(actorId);
    expect(client.calls.at(-1)?.args.p_to_state).toBe("REVIEWED_LOCAL_LESSON");
  });

  it("maps stale database writes to a reload-required concurrency error", async () => {
    const experiment = createExperiment(syntheticExperimentDefinition());
    const { client, ledger } = service();
    client.failure = { code: "40001", message: "stale projection" };

    await expect(
      ledger.transitionExperiment(experiment, {
        transition_id: transitionId,
        to_state: "READY_FOR_REVIEW",
        occurred_at: "2026-08-30T09:00:00.000Z",
        reason: "Submit the immutable definition for review.",
      }),
    ).rejects.toMatchObject({
      code: "CONCURRENT_MODIFICATION",
    } satisfies Partial<ExperimentLedgerPersistenceError>);
  });

  it("requires an authenticated server session before creating the production repository", async () => {
    const client = new MockLedgerClient();
    createSupabaseServerClient.mockResolvedValue(client);
    const experiment = createExperiment(syntheticExperimentDefinition());

    await persistExperimentLedgerExperiment(experiment);

    expect(requireUser).toHaveBeenCalledOnce();
    expect(createSupabaseServerClient).toHaveBeenCalledOnce();
    expect(client.calls[0]?.name).toBe("create_experiment_ledger_experiment");
  });
});
