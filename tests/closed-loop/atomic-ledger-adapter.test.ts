import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { makePlannerV2Input } from "../../evaluation/experiment-planner-v2/scenario-inputs";
import {
  createAtomicLedgerDraftAdapter,
  createReadOnlyClosedLoopV1Orchestrator,
  type AtomicLedgerRpcClient,
} from "../../lib/closed-loop/v1";

const authorityId = "71000000-0000-4000-8000-000000000001";

function input(bundle: ReturnType<typeof makePlannerV2Input>["planner_input"]["decision_context"]) {
  return {
    decision_context_input: {
      businessId: bundle.business_id,
      task: "Prepare one governed activation experiment draft.",
      query: "What reversible onboarding experiment should be reviewed next?",
      requestedUses: ["EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"] as const,
      measurementSnapshotId: bundle.measurement.snapshot_id!,
    },
    planned_at: "2026-09-01T00:00:00Z",
    freshness_policy: {
      maximum_context_age_hours: 48,
      maximum_knowledge_age_hours: 96,
    },
  };
}

function harness(actorErrorCode?: string) {
  const fixture = makePlannerV2Input(31);
  const authorityCalls: Readonly<Record<string, unknown>>[] = [];
  const actorCalls: Readonly<Record<string, unknown>>[] = [];
  const authorityClient: AtomicLedgerRpcClient = {
    async rpc(_name, args) {
      authorityCalls.push(args);
      return {
        data: {
          authority_id: authorityId,
          expires_at: "2026-09-01T00:05:00.000Z",
        },
        error: null,
      };
    },
  };
  const actorClient: AtomicLedgerRpcClient = {
    async rpc(_name, args) {
      actorCalls.push(args);
      if (actorErrorCode) {
        return { data: null, error: { code: actorErrorCode, message: "synthetic" } };
      }
      const definition = args.p_definition as Readonly<Record<string, unknown>>;
      return {
        data: {
          experiment_id: definition.experiment_id,
          checked_precondition_hash: args.p_precondition_hash,
          idempotent_replay: false,
        },
        error: null,
      };
    },
  };
  const persistDraft = createAtomicLedgerDraftAdapter({
    authorityClient,
    actorClient,
    authenticatedActorId: "72000000-0000-4000-8000-000000000001",
  });
  const orchestrator = createReadOnlyClosedLoopV1Orchestrator({
    buildDecisionContext: async () => fixture.planner_input.decision_context,
    diagnose: async () => fixture.planner_input.diagnosis,
    proposeCandidates: async () => ({
      candidates: fixture.planner_input.candidates,
      reviews: fixture.reviews,
    }),
    persistDraft,
  });
  return { fixture, orchestrator, authorityCalls, actorCalls };
}

describe("production atomic Ledger DRAFT adapter", () => {
  it("pins the complete decision chain before one authoritative DRAFT RPC", async () => {
    const { fixture, orchestrator, authorityCalls, actorCalls } = harness();

    const result = await orchestrator.run(input(fixture.planner_input.decision_context));

    expect(result.status).toBe("DRAFT_PERSISTED");
    expect(authorityCalls).toHaveLength(1);
    expect(actorCalls).toHaveLength(1);
    expect(authorityCalls[0]?.p_precondition).toMatchObject({
      planner_proposal_hash: result.planner_plan_hash,
      ledger_definition_hash: result.ledger_definition_hash,
      metric_definition_versions: expect.any(Object),
      quality_assessment_ids: expect.any(Array),
    });
    expect(actorCalls[0]).toMatchObject({
      p_authority_id: authorityId,
      p_definition_hash: result.ledger_definition_hash,
    });
  });

  it("maps a database serialization failure to STALE_DECISION_CONTEXT", async () => {
    const { fixture, orchestrator } = harness("40001");

    await expect(
      orchestrator.run(input(fixture.planner_input.decision_context)),
    ).rejects.toMatchObject({ code: "STALE_DECISION_CONTEXT" });
  });
});
