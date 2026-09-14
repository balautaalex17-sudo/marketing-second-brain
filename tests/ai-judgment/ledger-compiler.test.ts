import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { makePlannerV2Input } from "@/evaluation/experiment-planner-v2/scenario-inputs";
import { contextFromBundle } from "@/lib/ai-judgment/evidence";
import { deepFreeze, sha256Canonical } from "@/lib/decision-context/v0/canonical";
import { compileJudgmentLedger } from "@/lib/ai-judgment/ledger-compiler";
import { newRun } from "@/lib/ai-judgment/runner";
import { planBinarySample, runNumericalResearch } from "@/lib/ai-judgment/numerical-tools";
import { proposal, assessment, policy, route, now, runId, actorId, context } from "./fixtures";
function specimen() {
  const fixture = makePlannerV2Input(31),
    base = fixture.planner_input.decision_context;
  const withMetric = {
    ...base,
    measurement: {
      ...base.measurement,
      metrics: [
        ...base.measurement.metrics,
        {
          ...base.measurement.metrics[0],
          metric_definition_id: "55555555-5555-4555-8555-555555555555",
          metric_key: "activation_rate",
          kind: "ACTIVATION",
          definition_hash: "1".repeat(64),
          observed_value: 0.3,
        },
      ],
    },
  };
  const bundle = deepFreeze({
      ...withMetric,
      provenance: {
        ...withMetric.provenance,
        bundle_hash: sha256Canonical({
          ...withMetric,
          provenance: Object.fromEntries(
            Object.entries(withMetric.provenance).filter(([key]) => key !== "bundle_hash"),
          ),
        }),
      },
    }),
    c = contextFromBundle(bundle, [], now, 30);
  const blueprint = structuredClone(fixture.planner_input.candidates[0]);
  const planning = {
    baselineRate: 0.3,
    minimumDetectableAbsoluteEffect: 0.03,
    eligibleCustomersPerDay: 1000,
    maximumDays: 30,
    conversionDelayDays: 7,
    metricDefinitionId: "55555555-5555-4555-8555-555555555555",
    metricDefinitionVersion: 1,
    allocation: "equal_independent_randomized",
  };
  const sample = planBinarySample(planning);
  blueprint.candidate_id = "fit";
  blueprint.design.intervention.description = "Review lead fit";
  blueprint.hypothesis.mechanism = "Separate acquisition fit from delayed conversion";
  blueprint.hypothesis.rationale_evidence_refs = ["PRODUCT-FACT-1", "PROFESSIONAL-PRIOR-1"];
  blueprint.budget.total_cap_minor = 0;
  blueprint.budget.daily_cap_minor = 0;
  blueprint.design.assignment.unit = "independent_customer";
  blueprint.design.exposure.minimum_exposure = sample.totalSample;
  blueprint.design.exposure.maximum_exposure = sample.totalSample;
  blueprint.design.exposure.planned_start_at = "2026-09-14T00:00:00Z";
  blueprint.design.exposure.planned_end_at = "2026-10-14T00:00:00Z";
  blueprint.analysis_plan.analysis_method = "binary-newcombe.1";
  blueprint.analysis_plan.minimum_sample_size = sample.totalSample;
  const source = { ...context().evidence[0], tenantId: c.tenantId, businessId: c.businessId };
  c.evidence.push(
    source,
    { ...source, id: "design:test", content: JSON.stringify({ value: blueprint }) },
    { ...source, id: "planning:test", content: JSON.stringify({ value: planning }) },
  );
  const request = {
    id: "sample",
    method: "binary_sample_plan" as const,
    sourceRecordId: "planning:test",
    question: "Feasible sample?",
    missingFact: "Sample size",
    mechanismIds: [],
    sourceOrMethod: "Source plan",
    ifAnswerA: "Draft",
    ifAnswerB: "Study",
    whyWorthInvestigating: "Avoid infeasible experiment",
  };
  c.evidence.push(...runNumericalResearch(request, c.evidence, now).evidence);
  const p = proposal(c);
  p.candidates[0].workType = "experiment";
  p.candidates[0].experimentIntent = "controlled_comparison";
  p.candidates[0].operationalDesignEvidenceId = "design:test";
  const run = newRun({
    id: runId,
    operationId: runId,
    actorId,
    question: "Review the selected experiment",
    context: c,
    policy,
    routes: [route],
    now,
  });
  run.status = "ready_for_review";
  run.proposal = p;
  run.assessment = assessment(p);
  return { run, bundle, blueprint };
}
describe("selected AI candidate to unchanged atomic Ledger draft contract", () => {
  it("preserves the selected candidate rather than using the baseline's ranked answer", () => {
    const { run, bundle } = specimen();
    const compiled = compileJudgmentLedger(run, bundle);
    expect(compiled.experiment.state).toBe("DRAFT");
    expect(compiled.experiment.diagnosis_reference.diagnosis_id).toBe(run.id);
    expect(compiled.experiment.design.intervention.description).toBe(
      run.proposal!.candidates[0].proposedChange,
    );
    expect(compiled.experiment.budget.spend_authorized).toBe(false);
    expect(compiled.experiment.design.exposure.action_authorized).toBe(false);
    expect(compiled.precondition.product_source_revision).toBe(
      bundle.provenance.authority_revision!.product_revision,
    );
    expect(compileJudgmentLedger(run, bundle).experiment.definition_hash).toBe(
      compiled.experiment.definition_hash,
    );
  });
  it.each([
    "missing-design",
    "wrong-intervention",
    "unrelated-sample",
    "infeasible-allocation",
    "paid-budget",
  ])("rejects %s before any Ledger mutation", (kind) => {
    const { run, bundle, blueprint } = specimen();
    if (kind === "missing-design") run.proposal!.candidates[0].operationalDesignEvidenceId = null;
    if (kind === "wrong-intervention")
      blueprint.design.intervention.description = "Different action";
    if (kind === "unrelated-sample")
      run.context.evidence = run.context.evidence.filter((e) => !e.id.startsWith("calculation:"));
    if (kind === "infeasible-allocation") blueprint.design.assignment.unit = "session";
    if (kind === "paid-budget") blueprint.budget.total_cap_minor = 1;
    run.context.evidence.find((e) => e.id === "design:test")!.content = JSON.stringify({
      value: blueprint,
    });
    expect(() => compileJudgmentLedger(run, bundle)).toThrow();
  });
});
