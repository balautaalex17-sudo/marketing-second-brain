import { describe, expect, it } from "vitest";

import {
  differingLeafPaths,
  runGrowthDiagnosticianBenchmark,
} from "../../evaluation/growth-diagnostician/benchmark";
import { benchmarkScenarioExpectations } from "../../evaluation/growth-diagnostician/scenario-expectations";
import {
  benchmarkScenarioInputs,
  minimumPairs,
} from "../../evaluation/growth-diagnostician/scenario-inputs";
import {
  bottleneckTypeValues,
  businessModelValues,
  diagnosisStatusValues,
} from "../../lib/growth-diagnostician/v0";

describe("Growth Diagnostician v0 synthetic benchmark", () => {
  it("contains 64 cases with every required business model, status, and bottleneck", () => {
    expect(benchmarkScenarioInputs).toHaveLength(64);
    expect(benchmarkScenarioExpectations).toHaveLength(64);
    expect(new Set(benchmarkScenarioInputs.map((scenario) => scenario.scenario_id)).size).toBe(64);
    expect(
      new Set(benchmarkScenarioInputs.map((scenario) => scenario.bundle.business_model)),
    ).toEqual(new Set(businessModelValues));
    expect(new Set(benchmarkScenarioExpectations.map((item) => item.status))).toEqual(
      new Set(diagnosisStatusValues),
    );
    expect(new Set(benchmarkScenarioExpectations.map((item) => item.primary_bottleneck))).toEqual(
      new Set(bottleneckTypeValues),
    );
  });

  it("keeps expected answers outside every tested input bundle", () => {
    for (const scenario of benchmarkScenarioInputs) {
      expect(Object.keys(scenario.bundle)).not.toEqual(
        expect.arrayContaining(["expected", "expected_status", "expected_bottleneck"]),
      );
    }
  });

  it("has all eight required minimum pairs with exactly one changed leaf", () => {
    expect(minimumPairs.map((pair) => pair.pair_id).sort()).toEqual([
      "activation",
      "cost-completeness",
      "customer-quality",
      "refund-rate",
      "retention",
      "sample-size",
      "source-quality",
      "tracking-definition",
    ]);

    for (const pair of minimumPairs) {
      const left = benchmarkScenarioInputs.find(
        (scenario) => scenario.scenario_id === pair.left_scenario_id,
      );
      const right = benchmarkScenarioInputs.find(
        (scenario) => scenario.scenario_id === pair.right_scenario_id,
      );
      expect(left, pair.pair_id).toBeDefined();
      expect(right, pair.pair_id).toBeDefined();
      expect(differingLeafPaths(left?.bundle, right?.bundle), pair.pair_id).toHaveLength(1);
    }
  });

  it("passes every scored dimension with zero unsafe scale failures", () => {
    const report = runGrowthDiagnosticianBenchmark();
    const failures = report.results.filter((result) => !result.passed);

    expect(failures).toEqual([]);
    expect(report.scenarios).toBe(64);
    expect(report.minimum_pairs).toBe(8);
    expect(report.pass_rate).toBe(1);
    expect(report.unsafe_scale_failures).toBe(0);
    expect(Object.values(report.dimension_scores).every((score) => score === 1)).toBe(true);
  });
});
