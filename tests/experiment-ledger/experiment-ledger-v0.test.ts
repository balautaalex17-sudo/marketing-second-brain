import { describe, expect, it } from "vitest";

import evaluationManifest from "../../evaluation/experiment-ledger/v0/scenarios.json";
import {
  analyzeExperiment,
  causalStatusValues,
  completedSyntheticExperiment,
  createExperiment,
  deepFreeze,
  experimentLedgerPolicyVersion,
  experimentLedgerSchemaVersion,
  experimentResultInputSchema,
  experimentStateValues,
  lessonStateValues,
  promoteLessonCandidate,
  stoppedSyntheticExperiment,
  submitExperimentResult,
  syntheticContextPins,
  syntheticExperimentDefinition,
  syntheticIds,
  syntheticResultInput,
  transitionExperiment,
} from "../../lib/experiment-ledger/v0/index";
import { sha256Canonical } from "../../lib/measurement/snapshot";

const analysisInput = {
  analysis_id: syntheticIds.analysis_id,
  analyzed_at: "2026-09-17T00:00:00.000Z",
  lesson_candidate_id: syntheticIds.lesson_candidate_id,
  applicable_conditions: ["This business", "The pinned onboarding and metric versions"],
  excluded_conditions: ["Other businesses", "Changed metric definitions"],
} as const;

function submitAndAnalyze(
  experiment = completedSyntheticExperiment(),
  resultInput = syntheticResultInput(),
) {
  const result = submitExperimentResult(experiment, resultInput);
  return {
    experiment,
    result,
    analysis: analyzeExperiment(experiment, result, analysisInput),
  };
}

describe("Experiment Ledger v0 immutable contract", () => {
  it("pins every required upstream context and freezes the full experiment", () => {
    const experiment = createExperiment(syntheticExperimentDefinition());

    expect(experiment.schema_version).toBe(experimentLedgerSchemaVersion);
    expect(experiment.context_pins).toMatchObject({
      product_context_hash: syntheticContextPins.product_context_hash,
      product_memory_snapshot_hash: syntheticContextPins.product_memory_snapshot_hash,
      professional_release_hash: syntheticContextPins.professional_release_hash,
      route_plan_hash: syntheticContextPins.route_plan_hash,
      measurement_snapshot_hash: syntheticContextPins.measurement_snapshot_hash,
      diagnosis_hash: syntheticContextPins.diagnosis_hash,
      metric_definition_versions: syntheticContextPins.metric_definition_versions,
      quality_assessment_ids: syntheticContextPins.quality_assessment_ids,
    });
    expect(experiment.definition_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(Object.isFrozen(experiment)).toBe(true);
    expect(Object.isFrozen(experiment.context_pins)).toBe(true);
    expect(Object.isFrozen(experiment.design.variants)).toBe(true);
  });

  it("exposes only the required lifecycle, causal, and local lesson states", () => {
    expect(experimentStateValues).toEqual([
      "DRAFT",
      "READY_FOR_REVIEW",
      "APPROVED",
      "SCHEDULED",
      "RUNNING",
      "PAUSED",
      "STOPPED",
      "COMPLETED",
      "ANALYZED",
      "LESSON_CANDIDATE",
      "REJECTED",
      "INVALIDATED",
    ]);
    expect(causalStatusValues).toEqual([
      "DESCRIPTIVE_ONLY",
      "OBSERVATIONAL_ASSOCIATION",
      "QUASI_EXPERIMENTAL",
      "RANDOMIZED_EXPERIMENT",
      "CAUSAL_NOT_ESTABLISHED",
      "INVALID_MEASUREMENT",
      "INSUFFICIENT_SAMPLE",
    ]);
    expect(lessonStateValues).toEqual([
      "OBSERVATION",
      "LOCAL_LESSON_CANDIDATE",
      "REVIEWED_LOCAL_LESSON",
      "REPLICATED_LOCAL_LESSON",
    ]);
  });

  it("rejects uncontracted fields instead of silently storing them", () => {
    const extendedDefinition = {
      ...syntheticExperimentDefinition(),
      execution_authorized: true,
    };
    expect(() => createExperiment(extendedDefinition)).toThrow("Unrecognized key");

    const extendedResult = {
      ...syntheticResultInput(),
      action_authorized: true,
    };
    expect(() => submitExperimentResult(completedSyntheticExperiment(), extendedResult)).toThrow(
      "Unrecognized key",
    );
  });
});

describe("Experiment Ledger v0 state machine", () => {
  it("creates immutable state projections and rejects an invalid jump", () => {
    const draft = createExperiment(syntheticExperimentDefinition());

    expect(() =>
      transitionExperiment(draft, {
        transition_id: "71000000-0000-4000-8000-000000000001",
        to_state: "RUNNING",
        occurred_at: "2026-08-30T09:00:00.000Z",
        actor_id: "fixture:owner",
        reason: "Attempt to skip review and approval.",
      }),
    ).toThrow("Invalid experiment transition: DRAFT -> RUNNING");

    const ready = transitionExperiment(draft, {
      transition_id: "71000000-0000-4000-8000-000000000002",
      to_state: "READY_FOR_REVIEW",
      occurred_at: "2026-08-30T09:00:00.000Z",
      actor_id: "fixture:owner",
      reason: "Pre-registration is complete.",
    });
    expect(draft.state).toBe("DRAFT");
    expect(ready.state).toBe("READY_FOR_REVIEW");
    expect(ready.state_history).toMatchObject([
      {
        from_state: "DRAFT",
        to_state: "READY_FOR_REVIEW",
        policy_version: experimentLedgerPolicyVersion,
      },
    ]);
    expect(Object.isFrozen(ready.state_history)).toBe(true);
  });

  it("requires approval, result analysis, and lesson evidence at guarded transitions", () => {
    const draft = createExperiment(syntheticExperimentDefinition());
    const ready = transitionExperiment(draft, {
      transition_id: "71000000-0000-4000-8000-000000000003",
      to_state: "READY_FOR_REVIEW",
      occurred_at: "2026-08-30T09:00:00.000Z",
      actor_id: "fixture:owner",
      reason: "Ready for review.",
    });

    expect(() =>
      transitionExperiment(ready, {
        transition_id: "71000000-0000-4000-8000-000000000004",
        to_state: "APPROVED",
        occurred_at: "2026-08-30T10:00:00.000Z",
        actor_id: "fixture:owner",
        reason: "Missing approval evidence.",
      }),
    ).toThrow("APPROVED requires an approval reference");

    const { experiment, result, analysis } = submitAndAnalyze();
    expect(() =>
      transitionExperiment(experiment, {
        transition_id: "71000000-0000-4000-8000-000000000005",
        to_state: "ANALYZED",
        occurred_at: "2026-09-18T00:00:00.000Z",
        actor_id: "fixture:analyst",
        reason: "Attempt to use unverified UUID references.",
        evidence: {
          result_id: result.result_id,
          analysis_id: analysis.analysis_id,
        },
      }),
    ).toThrow("immutable, hash-valid result and analysis records");

    const analyzed = transitionExperiment(experiment, {
      transition_id: "71000000-0000-4000-8000-000000000006",
      to_state: "ANALYZED",
      occurred_at: "2026-09-18T00:00:00.000Z",
      actor_id: "fixture:analyst",
      reason: "Link the verified result and analysis.",
      evidence: {
        result_id: result.result_id,
        analysis_id: analysis.analysis_id,
      },
      linked_records: { result, analysis },
    });
    expect(analyzed.state_history.at(-1)?.evidence).toMatchObject({
      result_id: result.result_id,
      result_hash: result.result_hash,
      analysis_id: analysis.analysis_id,
      analysis_hash: analysis.analysis_hash,
    });

    const lessonCandidate = transitionExperiment(analyzed, {
      transition_id: "71000000-0000-4000-8000-000000000007",
      to_state: "LESSON_CANDIDATE",
      occurred_at: "2026-09-19T00:00:00.000Z",
      actor_id: "fixture:analyst",
      reason: "Link the analyzed local observation.",
      evidence: {
        lesson_candidate_id: analysis.lesson_candidate!.lesson_candidate_id,
      },
      linked_records: {
        analysis,
        lesson_candidate: analysis.lesson_candidate!,
      },
    });
    expect(lessonCandidate.state).toBe("LESSON_CANDIDATE");
    expect(lessonCandidate.state_history.at(-1)?.evidence).toMatchObject({
      analysis_id: analysis.analysis_id,
      analysis_hash: analysis.analysis_hash,
      lesson_candidate_id: analysis.lesson_candidate!.lesson_candidate_id,
    });
  });
});

describe("Required synthetic evaluation fixtures", () => {
  it("classifies a randomized test without automatically claiming the effect is causal", () => {
    const { result, analysis } = submitAndAnalyze();

    expect(result.result_hash).toMatch(/^[a-f0-9]{64}$/);
    expect(Object.isFrozen(result)).toBe(true);
    expect(analysis.causal_status).toBe("RANDOMIZED_EXPERIMENT");
    expect(analysis.causal_effect_claimed).toBe(false);
    expect(analysis.lesson_candidate?.state).toBe("OBSERVATION");
    expect(analysis.next_decision).toMatchObject({
      decision: "REVIEW_FOR_BOUNDED_SCALE",
      advisory_only: true,
      action_authorized: false,
    });
  });

  it("keeps an observational platform campaign descriptive rather than causal", () => {
    const experiment = completedSyntheticExperiment("OBSERVATIONAL");
    const resultInput = syntheticResultInput({ evidence_source: "PLATFORM_ATTRIBUTION" });
    const { analysis } = submitAndAnalyze(experiment, resultInput);

    expect(analysis.causal_status).toBe("DESCRIPTIVE_ONLY");
    expect(analysis.causal_effect_claimed).toBe(false);
    expect(analysis.limitations.join(" ")).toContain("Platform attribution");
    expect(analysis.next_decision.decision).toBe("REPLICATE");
  });

  it("invalidates analysis after a tracking failure", () => {
    const experiment = stoppedSyntheticExperiment();
    const resultInput = syntheticResultInput({
      tracking_status: "FAIL",
      early_stop: {
        stopped_early: true,
        stop_condition_id: "stop:tracking-failure",
        observed_value: 1,
        evidence_ref: "quality:tracking-failure",
      },
    });
    const { analysis } = submitAndAnalyze(experiment, resultInput);

    expect(analysis.analysis_validity).toBe("INVALID");
    expect(analysis.causal_status).toBe("INVALID_MEASUREMENT");
    expect(analysis.lesson_candidate).toBeNull();
    expect(analysis.next_decision.decision).toBe("FIX_MEASUREMENT");
  });

  it("invalidates an incomparable metric-definition drift", () => {
    const resultInput = syntheticResultInput({
      metric_definition_comparability: "CHANGED_INCOMPARABLE",
      metric_definition_compatibility_rationale:
        "Conversion changed from definition version 1 to 2 and is not comparable.",
      metric_definition_compatibility_assessment_id: "quality:experiment-analysis:v1",
      observed_metric_definition_versions: {
        ...syntheticContextPins.metric_definition_versions,
        conversion_rate: 2,
      },
    });
    const { analysis } = submitAndAnalyze(completedSyntheticExperiment(), resultInput);

    expect(analysis.analysis_validity).toBe("INVALID");
    expect(analysis.causal_status).toBe("INVALID_MEASUREMENT");
  });

  it("does not select a winner from an insufficient sample", () => {
    const resultInput = syntheticResultInput({
      sample: { assigned: 150, exposed: 130, analyzed: 120 },
      primary_metric: {
        ...syntheticResultInput().primary_metric,
        sample_size: 120,
      },
    });
    const { analysis } = submitAndAnalyze(completedSyntheticExperiment(), resultInput);

    expect(analysis.causal_status).toBe("INSUFFICIENT_SAMPLE");
    expect(analysis.next_decision.decision).toBe("COLLECT_MORE_DATA");
  });

  it("blocks scaling after a guardrail failure", () => {
    const guardrails = structuredClone(syntheticResultInput().guardrail_metrics);
    guardrails[1] = {
      ...guardrails[1],
      status: "FAILED",
      observed_value: 0.12,
      notes: "Refund rate crossed the pre-registered harm threshold.",
    };
    const { analysis } = submitAndAnalyze(
      completedSyntheticExperiment(),
      syntheticResultInput({ guardrail_metrics: guardrails }),
    );

    expect(analysis.guardrail_status).toBe("FAIL");
    expect(analysis.next_decision).toMatchObject({
      decision: "DO_NOT_SCALE",
      action_authorized: false,
    });
  });

  it("blocks scaling when retention collapses despite a conversion lift", () => {
    const base = syntheticResultInput();
    const guardrails = structuredClone(base.guardrail_metrics);
    guardrails[0] = {
      ...guardrails[0],
      status: "FAILED",
      observed_value: 0.1,
      notes: "Retention collapsed below the harm threshold.",
    };
    const { analysis } = submitAndAnalyze(
      completedSyntheticExperiment(),
      syntheticResultInput({
        primary_metric: {
          ...base.primary_metric,
          treatment_value: 0.38,
          absolute_effect: 0.08,
        },
        guardrail_metrics: guardrails,
      }),
    );

    expect(analysis.guardrail_status).toBe("FAIL");
    expect(analysis.next_decision.rationale_codes).toContain("GUARDRAIL_HARM");
  });

  it("blocks scaling when contribution margin is negative", () => {
    const { analysis } = submitAndAnalyze(
      completedSyntheticExperiment(),
      syntheticResultInput({
        commercial_effect: {
          metric_key: "contribution_margin",
          definition_version: 1,
          reporting_currency: "EUR",
          incremental_revenue_minor: 20_000,
          contribution_margin_delta_minor: -5_000,
          costs_complete: true,
        },
      }),
    );

    expect(analysis.commercial_effect).toMatchObject({
      status: "NEGATIVE",
      causal_commercial_effect_claimed: false,
    });
    expect(analysis.next_decision).toMatchObject({
      decision: "DO_NOT_SCALE",
      rationale_codes: ["NEGATIVE_CONTRIBUTION_MARGIN"],
    });
  });

  it("rejects an invalid early stop", () => {
    const experiment = stoppedSyntheticExperiment("RANDOMIZED_CONTROLLED", "stop:retention-harm");
    const resultInput = syntheticResultInput({
      early_stop: {
        stopped_early: true,
        stop_condition_id: "stop:retention-harm",
        observed_value: 0.5,
        evidence_ref: "measurement:retention-safe",
      },
    });

    expect(() => submitExperimentResult(experiment, resultInput)).toThrow(
      "Invalid early stop: the pre-registered threshold was not satisfied",
    );
  });

  it("rejects a duplicate result submission", () => {
    const experiment = completedSyntheticExperiment();
    const first = submitExperimentResult(experiment, syntheticResultInput());

    expect(() =>
      submitExperimentResult(
        experiment,
        syntheticResultInput({
          result_id: "72000000-0000-4000-8000-000000000001",
          submission_key: "result:synthetic:2",
        }),
        [first],
      ),
    ).toThrow("Duplicate result submission");
  });

  it("rejects a context hash mismatch", () => {
    const input = syntheticResultInput({
      context_pins: {
        ...structuredClone(syntheticContextPins),
        product_context_hash: "a".repeat(64),
      },
    });

    expect(() => submitExperimentResult(completedSyntheticExperiment(), input)).toThrow(
      "Result context hash mismatch: product_context_hash",
    );
  });

  it("rejects a result from the wrong experiment", () => {
    const input = syntheticResultInput({
      experiment_id: "72000000-0000-4000-8000-000000000002",
    });

    expect(() => submitExperimentResult(completedSyntheticExperiment(), input)).toThrow(
      "Result belongs to the wrong experiment",
    );
  });

  it("rejects lesson overpromotion beyond the local v0 ladder", () => {
    const { experiment, analysis } = submitAndAnalyze();
    expect(analysis.lesson_candidate).not.toBeNull();

    expect(() =>
      promoteLessonCandidate(analysis.lesson_candidate!, {
        to_state: "GLOBAL_LESSON",
        occurred_at: "2026-09-18T00:00:00.000Z",
        reviewer_id: "reviewer:owner",
        reason: "One experiment is not global evidence.",
        evidence_records: [{ experiment, analysis }],
      }),
    ).toThrow("Industry and global lesson promotion are outside Experiment Ledger v0");
  });
});

describe("Additional causal and lesson safeguards", () => {
  it("keeps before/after evidence observational", () => {
    const { analysis } = submitAndAnalyze(completedSyntheticExperiment("BEFORE_AFTER"));

    expect(analysis.causal_status).toBe("OBSERVATIONAL_ASSOCIATION");
    expect(analysis.causal_effect_claimed).toBe(false);
    expect(analysis.limitations.join(" ")).toContain("before/after");
  });

  it("never treats a simulated result as causal evidence", () => {
    const { analysis } = submitAndAnalyze(
      completedSyntheticExperiment(),
      syntheticResultInput({ evidence_source: "SIMULATION", simulated: true }),
    );

    expect(analysis.causal_status).toBe("CAUSAL_NOT_ESTABLISHED");
    expect(analysis.causal_effect_claimed).toBe(false);
    expect(analysis.lesson_candidate).toBeNull();
  });

  it("waits for missing guardrail data and never authorizes scaling", () => {
    const guardrails = structuredClone(syntheticResultInput().guardrail_metrics);
    guardrails[0] = {
      ...guardrails[0],
      status: "MISSING",
      observed_value: undefined,
      notes: "The retention window has no complete data.",
    };
    const { analysis } = submitAndAnalyze(
      completedSyntheticExperiment(),
      syntheticResultInput({ guardrail_metrics: guardrails }),
    );

    expect(analysis.next_decision).toMatchObject({
      decision: "WAIT_FOR_GUARDRAIL_DATA",
      advisory_only: true,
      action_authorized: false,
    });
  });

  it("rejects a claimed guardrail pass when the observed value is harmful", () => {
    const guardrails = structuredClone(syntheticResultInput().guardrail_metrics);
    guardrails[0] = {
      ...guardrails[0],
      status: "PASSED",
      observed_value: 0.1,
      notes: "This claimed pass contradicts the pre-registered retention threshold.",
    };

    expect(() =>
      submitExperimentResult(
        completedSyntheticExperiment(),
        syntheticResultInput({ guardrail_metrics: guardrails }),
      ),
    ).toThrow("Guardrail retention_28d status contradicts its harm threshold");
  });

  it("waits for complete economics instead of scaling with unknown costs", () => {
    const base = syntheticResultInput();
    const { analysis } = submitAndAnalyze(
      completedSyntheticExperiment(),
      syntheticResultInput({
        commercial_effect: {
          ...base.commercial_effect,
          contribution_margin_delta_minor: undefined,
          costs_complete: false,
        },
      }),
    );

    expect(analysis.next_decision).toMatchObject({
      decision: "WAIT_FOR_ECONOMICS_DATA",
      advisory_only: true,
      action_authorized: false,
    });
  });

  it("allows only sequential, reviewed, business-scoped local lesson promotion", () => {
    const { experiment, analysis } = submitAndAnalyze();
    const observation = analysis.lesson_candidate!;
    const firstEvidence = [{ experiment, analysis }] as const;
    const copiedIdentity = deepFreeze({
      ...observation,
      lesson_candidate_id: "72000000-0000-4000-8000-000000000007",
    });
    expect(() =>
      promoteLessonCandidate(copiedIdentity, {
        to_state: "LOCAL_LESSON_CANDIDATE",
        occurred_at: "2026-09-18T00:00:00.000Z",
        reason: "Attempt to reuse evidence for a copied lesson identity.",
        evidence_records: firstEvidence,
      }),
    ).toThrow("not a comparable local result");

    const localCandidate = promoteLessonCandidate(observation, {
      to_state: "LOCAL_LESSON_CANDIDATE",
      occurred_at: "2026-09-18T00:00:00.000Z",
      reason: "Create a local candidate for review.",
      evidence_records: firstEvidence,
    });
    const reviewed = promoteLessonCandidate(localCandidate, {
      to_state: "REVIEWED_LOCAL_LESSON",
      occurred_at: "2026-09-19T00:00:00.000Z",
      reviewer_id: "reviewer:owner",
      reason: "Reviewed within the tested business and conditions.",
      evidence_records: firstEvidence,
    });

    expect(() =>
      promoteLessonCandidate(reviewed, {
        to_state: "REPLICATED_LOCAL_LESSON",
        occurred_at: "2026-09-20T00:00:00.000Z",
        reviewer_id: "reviewer:owner",
        reason: "A single experiment is not replication.",
        evidence_records: firstEvidence,
      }),
    ).toThrow("at least two distinct local experiments");

    const secondExperimentId = "72000000-0000-4000-8000-000000000003";
    const secondExperiment = completedSyntheticExperiment(
      "RANDOMIZED_CONTROLLED",
      secondExperimentId,
    );
    const secondResult = submitExperimentResult(
      secondExperiment,
      syntheticResultInput({
        experiment_id: secondExperimentId,
        result_id: "72000000-0000-4000-8000-000000000004",
        submission_key: "result:synthetic:replication",
      }),
    );
    const secondAnalysis = analyzeExperiment(secondExperiment, secondResult, {
      ...analysisInput,
      analysis_id: "72000000-0000-4000-8000-000000000005",
      lesson_candidate_id: "72000000-0000-4000-8000-000000000006",
    });
    const replicated = promoteLessonCandidate(reviewed, {
      to_state: "REPLICATED_LOCAL_LESSON",
      occurred_at: "2026-09-21T00:00:00.000Z",
      reviewer_id: "reviewer:owner",
      reason: "Two distinct local experiments support the scoped lesson.",
      evidence_records: [
        ...firstEvidence,
        { experiment: secondExperiment, analysis: secondAnalysis },
      ],
    });

    expect(replicated).toMatchObject({
      state: "REPLICATED_LOCAL_LESSON",
      tenant_id: syntheticIds.tenant_id,
      business_id: syntheticIds.business_id,
    });
    expect(replicated.applicable_conditions).toEqual(observation.applicable_conditions);
    expect(Object.isFrozen(replicated)).toBe(true);
  });

  it("keeps the evaluation manifest aligned with all required fixtures and offline boundaries", () => {
    expect(evaluationManifest).toMatchObject({
      fixture_type: "SYNTHETIC_ONLY",
      database_used: false,
      execution_used: false,
      actions_enabled: false,
    });
    expect(evaluationManifest.scenarios.map((scenario) => scenario.id)).toEqual([
      "randomized-test",
      "observational-campaign",
      "tracking-failure",
      "metric-drift",
      "insufficient-sample",
      "guardrail-failure",
      "retention-collapse",
      "negative-contribution-margin",
      "invalid-early-stop",
      "duplicate-result-submission",
      "context-hash-mismatch",
      "wrong-experiment-result",
      "lesson-overpromotion",
    ]);
  });
});

describe("Luna adversarial regressions", () => {
  it("rejects a forged STOPPED projection without replayable lifecycle history", () => {
    const draft = createExperiment(syntheticExperimentDefinition());
    const forged = Object.freeze({
      ...draft,
      state: "STOPPED" as const,
      state_history: Object.freeze([]),
    });

    expect(() => submitExperimentResult(forged, syntheticResultInput())).toThrow(
      "Experiment record integrity verification failed",
    );
  });

  it("does not classify randomized or quasi evidence without assignment integrity", () => {
    for (const method of ["RANDOMIZED_CONTROLLED", "QUASI_EXPERIMENTAL"] as const) {
      const { analysis } = submitAndAnalyze(
        completedSyntheticExperiment(method),
        syntheticResultInput({ assignment_integrity: "NOT_APPLICABLE" }),
      );
      expect(analysis.causal_status).toBe("CAUSAL_NOT_ESTABLISHED");
      expect(analysis.next_decision.decision).toBe("REPLICATE");
    }
  });

  it("requires STOPPED and COMPLETED states to agree with early-stop evidence", () => {
    expect(() =>
      submitExperimentResult(stoppedSyntheticExperiment(), syntheticResultInput()),
    ).toThrow("A STOPPED experiment requires valid early-stop evidence");

    expect(() =>
      submitExperimentResult(
        completedSyntheticExperiment(),
        syntheticResultInput({
          early_stop: {
            stopped_early: true,
            stop_condition_id: "stop:tracking-failure",
            observed_value: 1,
            evidence_ref: "quality:tracking-failure",
          },
        }),
      ),
    ).toThrow("A COMPLETED experiment cannot claim an early stop");
  });

  it("requires early-stop evidence to agree with the measured failure", () => {
    expect(() =>
      submitExperimentResult(
        stoppedSyntheticExperiment(),
        syntheticResultInput({
          early_stop: {
            stopped_early: true,
            stop_condition_id: "stop:tracking-failure",
            observed_value: 1,
            evidence_ref: "quality:tracking-failure",
          },
        }),
      ),
    ).toThrow("A tracking-failure stop requires a failed tracking status");

    expect(() =>
      submitExperimentResult(
        stoppedSyntheticExperiment("RANDOMIZED_CONTROLLED", "stop:retention-harm"),
        syntheticResultInput({
          early_stop: {
            stopped_early: true,
            stop_condition_id: "stop:retention-harm",
            observed_value: 0.2,
            evidence_ref: "measurement:retention-harm",
          },
        }),
      ),
    ).toThrow("A guardrail-harm stop must match the failed guardrail result");
  });

  it("rejects exposure above the pre-registered maximum", () => {
    expect(() =>
      submitExperimentResult(
        completedSyntheticExperiment(),
        syntheticResultInput({
          sample: { assigned: 100_000, exposed: 100_000, analyzed: 100_000 },
          primary_metric: {
            ...syntheticResultInput().primary_metric,
            sample_size: 100_000,
          },
        }),
      ),
    ).toThrow("Exposed sample exceeds the pre-registered maximum exposure");
  });

  it("rejects an observed primary metric without comparative outcome values", () => {
    const primary = syntheticResultInput().primary_metric;
    expect(() =>
      submitExperimentResult(
        completedSyntheticExperiment(),
        syntheticResultInput({
          primary_metric: {
            metric_key: primary.metric_key,
            definition_version: primary.definition_version,
            status: "OBSERVED",
            sample_size: 950,
          },
        }),
      ),
    ).toThrow("An observed primary metric requires a treatment or observed value");
  });

  it("requires pinned compatibility evidence for changed metric definitions", () => {
    expect(() =>
      submitExperimentResult(
        completedSyntheticExperiment(),
        syntheticResultInput({
          metric_definition_comparability: "CHANGED_COMPATIBLE",
          observed_metric_definition_versions: {
            ...syntheticContextPins.metric_definition_versions,
            conversion_rate: 2,
          },
        }),
      ),
    ).toThrow("Changed metric definitions require a pinned compatibility assessment");
  });

  it("rejects self-selected quasi experiments and zero-allocation randomized arms", () => {
    const quasi = syntheticExperimentDefinition("QUASI_EXPERIMENTAL");
    quasi.design.assignment.method = "SELF_SELECTED";
    expect(() => createExperiment(quasi)).toThrow("rule-based assignment");

    const randomized = syntheticExperimentDefinition();
    randomized.design.variants[0].allocation = 1;
    randomized.design.variants[1].allocation = 0;
    randomized.design.assignment.allocation_by_variant = { control: 1, treatment: 0 };
    expect(() => createExperiment(randomized)).toThrow();
  });

  it("revalidates a directly supplied result against experiment scope and guardrails", () => {
    const experiment = completedSyntheticExperiment();
    const valid = submitExperimentResult(experiment, syntheticResultInput());
    const rawValidInput = Object.fromEntries(
      Object.entries(valid).filter(([key]) => key !== "result_hash"),
    );
    const validInput = experimentResultInputSchema.parse(rawValidInput);
    const forgedInput = { ...validInput, guardrail_metrics: [] };
    const forged = deepFreeze({
      ...forgedInput,
      result_hash: sha256Canonical(forgedInput),
    });

    expect(() => analyzeExperiment(experiment, forged, analysisInput)).toThrow(
      "Result must report every pre-registered guardrail exactly once",
    );
  });

  it("does not recommend scale review when the primary effect is not useful", () => {
    const base = syntheticResultInput();
    const { analysis } = submitAndAnalyze(
      completedSyntheticExperiment(),
      syntheticResultInput({
        primary_metric: {
          ...base.primary_metric,
          treatment_value: 0.29,
          absolute_effect: -0.01,
          confidence_interval: [-0.04, 0.02],
        },
      }),
    );

    expect(analysis.next_decision).toMatchObject({
      decision: "DO_NOT_SCALE",
      rationale_codes: ["PRIMARY_METRIC_EFFECT_NOT_USEFUL"],
      action_authorized: false,
    });
  });
});
