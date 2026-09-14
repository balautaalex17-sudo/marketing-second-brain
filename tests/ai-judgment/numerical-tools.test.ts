import { describe, expect, it } from "vitest";
import {
  analyzeBinaryStudy,
  planBinarySample,
  runNumericalResearch,
} from "@/lib/ai-judgment/numerical-tools";
import { context, now } from "./fixtures";
const input = {
  design: "independent_randomized_binary_fixed_horizon",
  metricDefinitionId: "paid-customers",
  metricDefinitionVersion: 1,
  allocationUnit: "independent_customer",
  windowFrom: "2026-08-01T00:00:00.000Z",
  windowTo: "2026-09-01T00:00:00.000Z",
  asOf: now,
  control: { successes: 100, total: 1000 },
  treatment: { successes: 120, total: 1000 },
  assignmentIntegrity: "verified",
  measurementIntegrity: "verified",
  missingOutcomes: 0,
  unplannedRepeatedLooks: false,
  synthetic: false,
  confounders: [],
  guardrailStatus: "pass",
};
const planning = {
  baselineRate: 0.1,
  minimumDetectableAbsoluteEffect: 0.02,
  eligibleCustomersPerDay: 1000,
  maximumDays: 30,
  conversionDelayDays: 7,
  metricDefinitionId: "paid-customers",
  metricDefinitionVersion: 1,
  allocation: "equal_independent_randomized",
};
describe("bounded source-bound statistical tools", () => {
  it("separates observed difference, interval uncertainty and causal identification", () => {
    const result = analyzeBinaryStudy(input);
    expect(result.observedRateDifference).toBeCloseTo(0.02, 12);
    // Independently generated with statsmodels 0.14.6, confint_proportions_2indep(method="newcomb").
    expect(result.descriptiveInterval95[0]).toBeCloseTo(-0.007492167515211062, 10);
    expect(result.descriptiveInterval95[1]).toBeCloseTo(0.047550667456339055, 10);
    expect(result.interval95![0]).toBeLessThan(0);
    expect(result.interval95![1]).toBeGreaterThan(0);
    expect(result.status).toBe("inconclusive");
    expect(result.estimatedCausalEffect).toBeCloseTo(0.02, 12);
  });
  it.each([
    { synthetic: true },
    { missingOutcomes: 1 },
    { unplannedRepeatedLooks: true },
    { assignmentIntegrity: "unknown" },
    { measurementIntegrity: "failed" },
    { confounders: ["Unequal post-assignment exclusions"] },
  ])("does not manufacture causal effects when identification fails: %j", (change) => {
    const result = analyzeBinaryStudy({ ...input, ...change });
    expect(result.estimatedCausalEffect).toBeNull();
    expect(result.interval95).toBeNull();
    expect(result.status).toBe("descriptive_only");
  });
  it("preserves delayed and adverse outcomes even if the primary rate increased", () => {
    expect(analyzeBinaryStudy({ ...input, asOf: "2026-08-15T00:00:00.000Z" }).status).toBe(
      "delayed",
    );
    expect(analyzeBinaryStudy({ ...input, guardrailStatus: "failed" }).status).toBe("adverse");
  });
  it.each([
    { control: { successes: 2, total: 1 } },
    { control: { successes: 0, total: 0 } },
    { design: "observational" },
    { windowTo: "2026-07-01T00:00:00.000Z" },
    { allocationUnit: "session" },
  ])("rejects invalid counts, windows and unsupported designs: %j", (change) =>
    expect(() => analyzeBinaryStudy({ ...input, ...change })).toThrow(),
  );
  it("handles zero/full successes without NaN or impossible bounds", () => {
    for (const successes of [0, 1]) {
      const r = analyzeBinaryStudy({
        ...input,
        control: { successes, total: 1 },
        treatment: { successes, total: 1 },
      });
      expect(r.descriptiveInterval95.every(Number.isFinite)).toBe(true);
      expect(r.descriptiveInterval95[0]).toBeGreaterThanOrEqual(-1);
      expect(r.descriptiveInterval95[1]).toBeLessThanOrEqual(1);
    }
  });
  it("identifies low-traffic infeasibility rather than inventing a small sample", () => {
    const feasible = planBinarySample(planning),
      slow = planBinarySample({ ...planning, eligibleCustomersPerDay: 2 });
    expect(feasible.status).toBe("planning_estimate");
    expect(slow.status).toBe("infeasible_within_horizon");
    expect(feasible.totalSample).toBeGreaterThan(7000);
    // statsmodels 0.14.6 normal approximation: 3840.8474824362734 per arm, rounded up.
    expect(feasible.samplePerArm).toBe(3841);
    expect(slow.totalSample).toBe(feasible.totalSample);
    expect(feasible.metricDefinitionId).toBe("paid-customers");
    expect(() => planBinarySample({ ...planning, baselineRate: 0.99 })).toThrow();
  });
  it("uses authorized stored inputs and preserves dependence identity", () => {
    const source = {
      ...context().evidence[0],
      id: "s".repeat(200),
      content: JSON.stringify({ value: planning }),
    };
    const request = {
      id: "n",
      method: "binary_sample_plan" as const,
      sourceRecordId: source.id,
      question: "Can this experiment finish?",
      missingFact: "Sample",
      mechanismIds: [],
      sourceOrMethod: "Stored planning inputs",
      ifAnswerA: "Experiment",
      ifAnswerB: "Study",
      whyWorthInvestigating: "Feasibility",
    };
    const r = runNumericalResearch(request, [source], now).evidence[0];
    expect(r.id.length).toBeLessThan(200);
    expect(r.dependenceKey).toBe(source.dependenceKey);
    expect(r.sourceId).toBe(source.id);
    expect(() =>
      runNumericalResearch({ ...request, sourceRecordId: "missing" }, [source], now),
    ).toThrow();
    expect(() =>
      runNumericalResearch(request, [{ ...source, kind: "professional_prior" }], now),
    ).toThrow();
  });
});
