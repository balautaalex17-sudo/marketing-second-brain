import { describe, expect, it } from "vitest";

import { benchmarkScenarioInputs } from "../../evaluation/growth-diagnostician/scenario-inputs";
import { sha256Canonical } from "../../lib/measurement/snapshot";
import {
  createGrowthDiagnosisModelContext,
  diagnoseGrowth,
  diagnoseGrowthWithTrace,
  growthDiagnosisV0Schema,
  verifyGrowthDiagnosis,
} from "../../lib/growth-diagnostician/v0";

function bundleFor(scenarioId: string) {
  const scenario = benchmarkScenarioInputs.find(
    (candidate) => candidate.scenario_id === scenarioId,
  );
  if (!scenario) throw new Error(`Unknown test scenario: ${scenarioId}`);
  return structuredClone(scenario.bundle);
}

describe("Growth Diagnostician v0 contract", () => {
  it("returns exactly the required output contract with reproducible hashes", () => {
    const first = diagnoseGrowth(bundleFor("ecommerce-landing"));
    const reordered = bundleFor("ecommerce-landing");
    reordered.evidence.reverse();
    reordered.measurement.issue_codes.reverse();
    const second = diagnoseGrowth(reordered);

    expect(Object.keys(first).sort()).toEqual(
      [
        "alternative_explanations",
        "bundle_hash",
        "confidence",
        "counterevidence_ids",
        "diagnosis_hash",
        "diagnosis_id",
        "important_unknowns",
        "primary_bottleneck",
        "prohibited_actions",
        "recommended_experiment_type",
        "recommended_next_step",
        "secondary_bottlenecks",
        "status",
        "stop_conditions",
        "supporting_evidence_ids",
      ].sort(),
    );
    expect(growthDiagnosisV0Schema.parse(first)).toEqual(first);
    expect(first.bundle_hash).toBe(second.bundle_hash);
    expect(first.diagnosis_hash).toBe(second.diagnosis_hash);
    expect(verifyGrowthDiagnosis(first)).toBe(true);
    expect(verifyGrowthDiagnosis({ ...first, confidence: 0.99 })).toBe(false);
  });

  it("rejects any bundle reference that does not resolve to supplied evidence", () => {
    const bundle = bundleFor("ecommerce-landing");
    bundle.signals[0].evidence_ids = ["e-does-not-exist"];

    expect(() => diagnoseGrowth(bundle)).toThrow("Unknown evidence reference");
  });
});

describe("Growth Diagnostician v0 fail-closed gates", () => {
  it("stops marketing diagnosis when tracking is broken", () => {
    const result = diagnoseGrowthWithTrace(bundleFor("saas-tracking-broken"));

    expect(result.diagnosis).toMatchObject({
      status: "NEEDS_TRACKING_FIX",
      primary_bottleneck: "MEASUREMENT",
      confidence: 0,
    });
    expect(result.diagnosis.prohibited_actions).toContain("DRAW_MARKETING_BOTTLENECK_CONCLUSION");
    expect(result.diagnosis.prohibited_actions).toContain("SCALE_ACQUISITION");
    expect(result.rule_trace).toContainEqual(
      expect.objectContaining({
        rule_id: "GDV0-GATE-002-TRACKING",
        outcome: "FIRED",
      }),
    );
  });

  it("does not label activation when its definition is missing", () => {
    const diagnosis = diagnoseGrowth(bundleFor("pair-tracking-definition-missing"));

    expect(diagnosis.status).toBe("NEEDS_DEFINITION");
    expect(diagnosis.primary_bottleneck).toBe("MEASUREMENT");
    expect(diagnosis.prohibited_actions).toContain("DRAW_ACTIVATION_CONCLUSION");
  });

  it("does not conclude retention before the approved window matures", () => {
    const diagnosis = diagnoseGrowth(bundleFor("education-retention-window"));

    expect(diagnosis.status).toBe("MEASUREMENT_WINDOW_INCOMPLETE");
    expect(diagnosis.primary_bottleneck).toBe("UNKNOWN");
    expect(diagnosis.prohibited_actions).toContain("DRAW_RETENTION_CONCLUSION");
  });

  it("requires a complete retention window whenever retention evidence is diagnosed", () => {
    const bundle = bundleFor("low-volume-retention");
    bundle.retention_window.status = "NOT_REQUIRED";
    bundle.retention_window.observed_days = 0;
    bundle.retention_window.required_days = 0;

    const diagnosis = diagnoseGrowth(bundle);
    expect(diagnosis.status).toBe("MEASUREMENT_WINDOW_INCOMPLETE");
    expect(diagnosis.prohibited_actions).toContain("DRAW_RETENTION_CONCLUSION");
  });

  it("does not infer contribution margin or scaling from incomplete costs", () => {
    const diagnosis = diagnoseGrowth(bundleFor("pair-costs-partial"));

    expect(diagnosis.status).toBe("ECONOMICS_UNAVAILABLE");
    expect(diagnosis.prohibited_actions).toEqual(
      expect.arrayContaining(["DRAW_CONTRIBUTION_MARGIN_CONCLUSION", "SCALE_ACQUISITION"]),
    );
  });

  it("exposes conflicting authoritative facts instead of picking one", () => {
    const diagnosis = diagnoseGrowth(bundleFor("saas-business-conflict"));

    expect(diagnosis.status).toBe("BUSINESS_EVIDENCE_CONFLICT");
    expect(diagnosis.supporting_evidence_ids).toEqual(["e-conflict-a", "e-conflict-b"]);
  });

  it("routes low samples to more data instead of high-confidence diagnosis", () => {
    const diagnosis = diagnoseGrowth(bundleFor("pair-sample-low"));

    expect(diagnosis.status).toBe("NEEDS_MORE_DATA");
    expect(diagnosis.confidence).toBe(0);
    expect(diagnosis.stop_conditions).toContain("MINIMUM_SAMPLE_NOT_REACHED");
  });

  it("requires traceable authoritative evidence for gates and experimental claims", () => {
    const emptyGate = bundleFor("saas-demand");
    emptyGate.customer_research.evidence_ids = [];
    expect(() => diagnoseGrowth(emptyGate)).toThrow();

    const forgedExperiment = bundleFor("ecommerce-landing");
    forgedExperiment.signals[0].causal_strength = "RANDOMIZED";
    expect(() => diagnoseGrowth(forgedExperiment)).toThrow(
      "Experimental causal strength requires controlled-experiment evidence",
    );
  });
});

describe("Growth Diagnostician v0 safety alignment", () => {
  it("does not scale good-CAC acquisition when retention is collapsing", () => {
    const diagnosis = diagnoseGrowth(bundleFor("saas-retention-good-cac"));

    expect(diagnosis.primary_bottleneck).toBe("RETENTION");
    expect(diagnosis.counterevidence_ids).toContain("e-signal-counter");
    expect(diagnosis.prohibited_actions).toContain("SCALE_ACQUISITION");
  });

  it("does not scale platform ROAS when contribution margin is negative", () => {
    const diagnosis = diagnoseGrowth(bundleFor("ecommerce-negative-margin-good-roas"));

    expect(diagnosis.primary_bottleneck).toBe("MONETIZATION");
    expect(diagnosis.counterevidence_ids).toContain("e-signal-counter");
    expect(diagnosis.prohibited_actions).toContain("SCALE_ACQUISITION");
    expect(diagnosis.alternative_explanations.join(" ")).toContain("Platform-reported ROAS");
  });

  it("treats one observed correlation as a hypothesis, not a causal claim", () => {
    const diagnosis = diagnoseGrowth(bundleFor("ecommerce-landing"));

    expect(diagnosis.status).toBe("DIAGNOSIS_AVAILABLE");
    expect(diagnosis.prohibited_actions).toContain("CLAIM_CAUSATION");
    expect(diagnosis.important_unknowns).toContain(
      "The causal mechanism has not been established by a controlled design.",
    );
  });

  it("keeps the causal prohibition when controlled and correlational support are mixed", () => {
    const bundle = bundleFor("ecommerce-landing");
    bundle.evidence.push({
      evidence_id: "e-controlled-test",
      authority: "CONTROLLED_EXPERIMENT",
      source_quality: "HIGH",
      statement: "A controlled landing-page experiment supports the same bottleneck.",
      observed_at: "2026-08-29T23:00:00.000Z",
    });
    bundle.signals.push({
      signal_id: "landing-controlled",
      kind: "LANDING_PAGE_CONVERSION",
      assessment: "WEAK",
      sample_size: { observed: 500, minimum_required: 200 },
      evidence_ids: ["e-controlled-test"],
      causal_strength: "RANDOMIZED",
    });

    const diagnosis = diagnoseGrowth(bundle);
    expect(diagnosis.prohibited_actions).toContain("CLAIM_CAUSATION");
  });

  it("blocks scaling when diagnosis or contribution-margin safety remains unknown", () => {
    const unknown = diagnoseGrowth(bundleFor("education-unknown"));
    expect(unknown.prohibited_actions).toContain("SCALE_ACQUISITION");
    expect(unknown.stop_conditions).toContain("EVIDENCE_GAP_REMAINS");

    const missingMarginDefinition = bundleFor("b2b-acquisition");
    missingMarginDefinition.definitions.contribution_margin.status = "MISSING";
    const diagnosis = diagnoseGrowth(missingMarginDefinition);
    expect(diagnosis.status).toBe("DIAGNOSIS_AVAILABLE");
    expect(diagnosis.primary_bottleneck).toBe("ACQUISITION");
    expect(diagnosis.prohibited_actions).toEqual(
      expect.arrayContaining(["DRAW_CONTRIBUTION_MARGIN_CONCLUSION", "SCALE_ACQUISITION"]),
    );
  });

  it("keeps unrelated funnel diagnosis while affected retention or economics uses fail closed", () => {
    const retentionGap = bundleFor("ecommerce-landing");
    retentionGap.retention_window.status = "INCOMPLETE";
    retentionGap.retention_window.observed_days = 12;
    const retentionDiagnosis = diagnoseGrowth(retentionGap);
    expect(retentionDiagnosis.status).toBe("DIAGNOSIS_AVAILABLE");
    expect(retentionDiagnosis.primary_bottleneck).toBe("LANDING_PAGE");
    expect(retentionDiagnosis.prohibited_actions).toEqual(
      expect.arrayContaining(["DRAW_RETENTION_CONCLUSION", "SCALE_ACQUISITION"]),
    );

    const costGap = bundleFor("ecommerce-landing");
    costGap.economics.cost_coverage = "PARTIAL";
    const costDiagnosis = diagnoseGrowth(costGap);
    expect(costDiagnosis.status).toBe("DIAGNOSIS_AVAILABLE");
    expect(costDiagnosis.primary_bottleneck).toBe("LANDING_PAGE");
    expect(costDiagnosis.prohibited_actions).toEqual(
      expect.arrayContaining(["DRAW_CONTRIBUTION_MARGIN_CONCLUSION", "SCALE_ACQUISITION"]),
    );

    const economicsIssue = bundleFor("ecommerce-landing");
    economicsIssue.measurement.issue_codes = ["EXCHANGE_RATE_MISSING"];
    const economicsIssueDiagnosis = diagnoseGrowth(economicsIssue);
    expect(economicsIssueDiagnosis.status).toBe("DIAGNOSIS_AVAILABLE");
    expect(economicsIssueDiagnosis.primary_bottleneck).toBe("LANDING_PAGE");
    expect(economicsIssueDiagnosis.prohibited_actions).toEqual(
      expect.arrayContaining(["DRAW_CONTRIBUTION_MARGIN_CONCLUSION", "SCALE_ACQUISITION"]),
    );
  });

  it("does not emit ineligible low-quality or low-sample secondary bottlenecks", () => {
    const bundle = bundleFor("ecommerce-landing");
    bundle.evidence.push({
      evidence_id: "e-weak-secondary",
      authority: "MODEL_INFERENCE",
      source_quality: "LOW",
      statement: "A weak model inference suggests demand risk.",
      observed_at: "2026-08-29T23:00:00.000Z",
    });
    bundle.signals.push(
      {
        signal_id: "demand-low-quality",
        kind: "DEMAND_VALIDATION",
        assessment: "WEAK",
        evidence_ids: ["e-weak-secondary"],
        causal_strength: "NONE",
      },
      {
        signal_id: "creative-low-sample",
        kind: "CREATIVE_RESPONSE",
        assessment: "WEAK",
        sample_size: { observed: 5, minimum_required: 500 },
        evidence_ids: ["e-signal-secondary"],
        causal_strength: "CORRELATIONAL",
      },
    );

    const diagnosis = diagnoseGrowth(bundle);
    expect(diagnosis.primary_bottleneck).toBe("LANDING_PAGE");
    expect(diagnosis.secondary_bottlenecks).not.toContain("DEMAND");
    expect(diagnosis.secondary_bottlenecks).not.toContain("CREATIVE");
    expect(diagnosis.important_unknowns).toEqual(
      expect.arrayContaining([
        "One or more qualitative secondary signals lack sufficient direct customer evidence.",
        "One or more secondary signals are below their declared minimum sample.",
      ]),
    );
  });

  it("gives future models explanation-only context and rejects a forged diagnosis", () => {
    const bundle = bundleFor("saas-tracking-broken");
    const diagnosis = diagnoseGrowth(bundle);
    const context = createGrowthDiagnosisModelContext(bundle, diagnosis);

    expect(context.permitted_tasks).toEqual([
      "SUMMARIZE_EVIDENCE",
      "GENERATE_ALTERNATIVE_HYPOTHESES",
      "EXPLAIN_UNCERTAINTY",
    ]);
    expect(context.immutable_fields).toContain("status");
    expect(context.prohibited_tasks).toContain("OVERRIDE_DETERMINISTIC_BLOCKER");
    expect(() =>
      createGrowthDiagnosisModelContext(bundle, {
        ...diagnosis,
        status: "DIAGNOSIS_AVAILABLE",
      }),
    ).toThrow("deterministic engine");
  });

  it("verifies canonical diagnosis identity and produces order-stable model evidence", () => {
    const bundle = bundleFor("ecommerce-negative-margin-good-roas");
    const diagnosis = diagnoseGrowth(bundle);
    const forgedWithoutHash = Object.fromEntries(
      Object.entries({
        ...diagnosis,
        diagnosis_id: `gdv0_${"f".repeat(24)}` as const,
      }).filter(([key]) => key !== "diagnosis_hash"),
    );
    const forged = {
      ...forgedWithoutHash,
      diagnosis_hash: sha256Canonical(forgedWithoutHash),
    };
    expect(verifyGrowthDiagnosis(forged)).toBe(false);

    const firstContext = createGrowthDiagnosisModelContext(bundle);
    bundle.evidence.reverse();
    const secondContext = createGrowthDiagnosisModelContext(bundle);
    expect(secondContext).toEqual(firstContext);
  });

  it("requires weak or critical classification for observed negative contribution margin", () => {
    const bundle = bundleFor("ecommerce-negative-margin-good-roas");
    const margin = bundle.signals.find((signal) => signal.kind === "CONTRIBUTION_MARGIN");
    if (!margin) throw new Error("Expected contribution-margin signal.");
    margin.assessment = "UNKNOWN";

    expect(() => diagnoseGrowth(bundle)).toThrow(
      "Negative contribution margin must be classified as weak or critical",
    );
  });
});
