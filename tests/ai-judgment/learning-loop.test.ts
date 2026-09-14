import { describe, expect, it, vi } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
vi.mock("server-only", () => ({}));
import { createDecisionEvidenceBuilder } from "@/lib/decision-context/v0/builder";
import { makePorts, makeProductContext, baseInput } from "../decision-context/fixtures";
import { contextFromBundle, validateProposal } from "@/lib/ai-judgment/evidence";
import { newRun, advanceRun } from "@/lib/ai-judgment/runner";
import { compileGuidedWork } from "@/lib/ai-judgment/compiler";
import { compileLearningCandidate } from "@/lib/ai-judgment/learning";
import { applyCommand, planReviews, blockers } from "@/lib/execution/workflow";
import {
  currentVersion,
  type Actor,
  type Command,
  type ExecutionRecord,
  type ReviewType,
} from "@/lib/execution/contracts";
import { context, proposal, assessment, policy, route, now, runId, actorId } from "./fixtures";
import type { DecisionContext, Proposal } from "@/lib/ai-judgment/contracts";

const actor: Actor = { ...context(), id: actorId, role: "owner", mode: "authenticated" };
const diagnosisInput = { ...baseInput, requestedUses: ["GROWTH_DIAGNOSIS" as const] };
let trace: ExecutionRecord[] = [];
const buildBundle = () =>
  createDecisionEvidenceBuilder(
    makePorts({
      product: makeProductContext({
        facts: [
          {
            record_id: "source-leads",
            key: "lead-mix",
            value: context().evidence[0].content,
            authority: "VERIFIED_FIRST_PARTY",
          },
        ],
        included_record_ids: ["source-leads", "DIR-1"],
        professional_conflicts: [],
      }),
    }),
  ).build(diagnosisInput);
async function syntheticJudgment(c: DecisionContext, p: Proposal) {
  let run = newRun({
    id: runId,
    operationId: runId,
    actorId,
    question: "Which lead friction should be investigated next?",
    context: c,
    policy,
    now,
    routes: [route],
  });
  for (let step = 0; step < 10 && run.status === "active"; step++)
    run = await advanceRun(run, {
      routes: [route],
      now: () => now,
      authorize: async () => ({ policy, sourceKey: c.sourceKey, executionKey: c.executionKey }),
      retrieve: async () => ({ evidence: [], limitation: "Synthetic local fixture only" }),
      provider: {
        generate: async (req) => ({
          output: req.task === "diagnose" ? p : assessment(p),
          responseId: `fixture-${step}`,
          model: route.model,
          inputTokens: 100,
          outputTokens: 200,
        }),
      },
    });
  expect(run.status, run.stopReason).toBe("ready_for_review");
  return run;
}
function send(record: ExecutionRecord, command: Command) {
  const next = applyCommand(record, command, actor, record.id, crypto.randomUUID(), now);
  trace.push(structuredClone(next));
  return next;
}
function review(record: ExecutionRecord, type: ReviewType) {
  return send(send(record, { type: "request_review", reviewType: type }), {
    type: "review",
    reviewType: type,
    decision: "approved",
    notes: "Synthetic fixture: reviewed exact version and source limitations",
    conditions: "",
  });
}
async function recordedOutcome() {
  const bundle = await buildBundle(),
    c = contextFromBundle(bundle, [], now, 30);
  const run = await syntheticJudgment(c, proposal(c));
  let record = compileGuidedWork(run, actor, now);
  trace = [structuredClone(record)];
  expect(record.state).toBe("draft");
  expect(record.reviews).toEqual([]);
  expect(() => send(record, { type: "start" })).toThrow();
  record = send(record, {
    type: "edit",
    plan: {
      ...currentVersion(record).plan,
      prerequisitesResolved: true,
      evidenceState: "current",
      measurementHealth: "fit_for_completion_check",
    },
  });
  for (const type of [...planReviews(record), "execution" as const]) record = review(record, type);
  expect(blockers(record)).toEqual([]);
  record = send(record, { type: "start" });
  expect(record.attempts.at(-1)?.confirmation).toBe("operator_reported");
  expect(() =>
    send(record, { type: "provider_update", outcome: "confirmed", note: "Fake provider success" }),
  ).toThrow();
  record = send(record, { type: "finish" });
  record = send(record, {
    type: "result",
    result: {
      deliveredVersion: currentVersion(record).number,
      actualAt: now,
      actualChannel: "Internal CRM review",
      actualAccount: "Manual synthetic fixture",
      deviations: "None in this plumbing fixture",
      failures: "",
      interruptions: "",
      primaryOutcome: "Synthetic review found documented follow-up omissions",
      secondaryOutcomes: "Customer impact unmeasured",
      baseline: "Unreviewed CRM entries",
      period: "One fixture review",
      sample: "20 explicitly synthetic entries",
      delayedOutcomes: "Not measured",
      attributionLimitations: "No causal conclusion; observations are synthetic",
      dataQuality: "completion_only",
      evidence: "Synthetic checklist",
      actualSpendMinor: 0,
      productionCostMinor: null,
      conclusion: "operationally_completed",
      interpretation: "Operational completion only",
      nextAction: "gather_more_evidence",
    },
  });
  return { bundle, record, run };
}
describe("connected manual result / reviewed memory loop (synthetic model and outcomes, not AI capability)", () => {
  it("uses existing reviews and carries a scoped observation into a subsequent recommendation", async () => {
    const first = await recordedOutcome();
    let record = review(first.record, "result");
    const originalResult = structuredClone(record.results.at(-1));
    const c = contextFromBundle(first.bundle, [record], now, 30),
      result = c.evidence.find((e) => e.kind === "result_observation")!;
    const p = proposal(c);
    p.outcomeInterpretations = [
      {
        resultEvidenceId: result.id,
        delivery: "Synthetic CRM review completed",
        observedPerformance: "Follow-up omissions recorded; customer impact unmeasured",
        causalEffectEvidenceId: null,
        uncertainty: "No controlled comparison",
        confounders: ["Selection and sales-cycle maturity unknown"],
        conditions: "Same lead cohort and review period only",
        applicabilityLimits: "No transfer to another business, audience or acquisition source",
        proposedLesson:
          "Review documented follow-up omissions before changing this cohort's acquisition message",
        nextDecision: "Prepare the scoped follow-up repair",
      },
    ];
    const interpretation = await syntheticJudgment(c, p);
    record = send(record, compileLearningCandidate(interpretation, record, result.id));
    expect(record.results.at(-1)).toEqual(originalResult);
    expect(
      contextFromBundle(first.bundle, [record], now, 30).evidence.some(
        (e) => e.kind === "reviewed_observation",
      ),
    ).toBe(false);
    record = review(record, "learning");
    const nextContext = contextFromBundle(first.bundle, [record], now, 30);
    const memory = nextContext.evidence.find((e) => e.kind === "reviewed_observation")!;
    expect(memory.sourceId).toBe(originalResult!.id);
    expect(memory.limitations.join(" ")).toContain("not a causal or transferable");
    expect(memory.content).toContain("Same lead cohort");
    const next = await syntheticJudgment(nextContext, proposal(nextContext, "repair"));
    expect(next.proposal!.selection.candidateId).not.toBe(
      first.run.proposal!.selection.candidateId,
    );
    expect(next.proposal!.memoryConsideration[0].evidenceId).toBe(memory.id);
    expect(record.learnings.at(-1)?.promotionState).toBe("reviewed_local_candidate");
    if (process.env.WRITE_JUDGMENT_DB_FIXTURE === "1") {
      const output = path.join(process.cwd(), "reports/ai-judgment");
      mkdirSync(output, { recursive: true });
      writeFileSync(
        path.join(output, "synthetic-loop.json"),
        JSON.stringify(
          {
            provenance:
              "Generated by actual runner/compiler/workflow with explicit synthetic model responses and outcomes. This is plumbing evidence, never a model capability score.",
            run: first.run,
            interpretation,
            next,
            executionVersions: trace,
          },
          null,
          2,
        ) + "\n",
      );
    }
    const expired = contextFromBundle(first.bundle, [record], "2026-11-01T00:00:00.000Z", 30);
    expect(expired.evidence.some((e) => e.kind === "reviewed_observation")).toBe(false);
    expect(expired.omitted.some((e) => e.id === memory.id)).toBe(true);
    expect(() =>
      contextFromBundle(
        first.bundle,
        [{ ...record, businessId: "20000000-0000-4000-8000-000000000003" }],
        now,
        30,
      ),
    ).toThrow(/scope/);
  });
  it("requires result review and rejects invented causal or foreign result links", async () => {
    const { bundle, record } = await recordedOutcome();
    const c = contextFromBundle(bundle, [record], now, 30),
      result = c.evidence.find((e) => e.kind === "result_observation")!;
    const p = proposal(c);
    p.outcomeInterpretations = [
      {
        resultEvidenceId: result.id,
        delivery: "Completed",
        observedPerformance: "Unmeasured",
        causalEffectEvidenceId: null,
        uncertainty: "Unknown",
        confounders: [],
        conditions: "Local only",
        applicabilityLimits: "No transfer",
        proposedLesson: "Investigate timing",
        nextDecision: "Inspect records",
      },
    ];
    const run = await syntheticJudgment(c, p);
    expect(() => compileLearningCandidate(run, record, result.id)).toThrow(/Review the exact/);
    p.outcomeInterpretations[0].causalEffectEvidenceId = "source-leads";
    expect(() => validateProposal(p, c)).toThrow(/causal interpretation/);
    p.outcomeInterpretations[0].resultEvidenceId = "another-result";
    expect(() => validateProposal(p, c)).toThrow(/original recorded/);
  });
  it("keeps critical facts and exposes omitted oversized records", async () => {
    const product = makeProductContext({
      facts: [
        { record_id: "huge", key: "oversized", value: "x".repeat(13000) },
        { record_id: "small", key: "objective", value: "Keep margin positive" },
      ],
    });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ product })).build(
      diagnosisInput,
    );
    const c = contextFromBundle(bundle, [], now, 30);
    expect(c.evidence.some((e) => e.id === "small")).toBe(true);
    expect(c.evidence.some((e) => e.id === "huge")).toBe(false);
    expect(c.omitted.some((e) => e.id === "huge")).toBe(true);
  });
});
