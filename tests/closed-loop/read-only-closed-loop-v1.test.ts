import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { makePlannerV2Input } from "../../evaluation/experiment-planner-v2/scenario-inputs";
import { createReadOnlyClosedLoopV1Orchestrator } from "../../lib/closed-loop/v1";
import { deepFreeze, sha256Canonical } from "../../lib/decision-context/v0/canonical";
import type { DecisionEvidenceBundle } from "../../lib/decision-context/v0/contract";
import { isDeepFrozen } from "../../lib/experiment-ledger/v0";
import type { DecisionEvidenceGrowthDiagnosis } from "../../lib/growth-diagnostician/v0/integration";

function orchestratorInput(bundle: DecisionEvidenceBundle) {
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

describe("read-only closed-loop v1", () => {
  it("persists one exact DRAFT with a complete immutable audit trace and no execution authority", async () => {
    const fixture = makePlannerV2Input(20);
    const reports: unknown[] = [];
    const persisted: unknown[] = [];
    const orchestrator = createReadOnlyClosedLoopV1Orchestrator({
      buildDecisionContext: async () => fixture.planner_input.decision_context,
      diagnose: async () => fixture.planner_input.diagnosis,
      proposeCandidates: async () => ({
        candidates: fixture.planner_input.candidates,
        reviews: fixture.reviews,
      }),
      persistDraft: async ({ experiment, precondition }) => {
        persisted.push(experiment);
        return {
          experiment,
          atomic_precondition_applied: true,
          checked_precondition_hash: precondition.precondition_hash,
        };
      },
      operationalReporter: {
        report: vi.fn(async (input) => {
          reports.push(input);
          return null;
        }),
      },
      clockMs: () => 1_000,
    });

    const result = await orchestrator.run(
      orchestratorInput(fixture.planner_input.decision_context),
    );

    expect(result.status).toBe("DRAFT_PERSISTED");
    expect(persisted).toHaveLength(1);
    expect(result.audit_trace.why_this_diagnosis.supporting_evidence_ids).toContain(
      "PRODUCT-FACT-1",
    );
    expect(result.audit_trace.why_this_experiment?.candidate_id).toBe(result.selected_candidate_id);
    expect(result.audit_trace.evidence_used).toEqual(["PRODUCT-FACT-1", "PROFESSIONAL-PRIOR-1"]);
    expect(result.audit_trace.evidence_omitted).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ reason: "NOT_SELECTED_BY_DIAGNOSIS_OR_EXPERIMENT" }),
      ]),
    );
    expect(result.human_review.status).toBe("PENDING_HUMAN_REVIEW");
    expect(result.human_review.draft_transition_authorized).toBe(false);
    expect(result.execution_port_present).toBe(false);
    expect(result.action_authorized).toBe(false);
    expect(result.spend_authorized).toBe(false);
    expect(result.publish_authorized).toBe(false);
    expect(result.lesson_promotion_authorized).toBe(false);
    expect(isDeepFrozen(result)).toBe(true);
    expect(reports).toHaveLength(1);
    expect(reports[0]).toMatchObject({
      stage: "TERMINAL",
      signal: { event_kind: "EXPERIMENT_DRAFT", status: "CREATED" },
    });
  });

  it("rejects every required stale or tampered identity before candidate planning", async () => {
    const fixture = makePlannerV2Input(21);
    const baseDiagnosis = fixture.planner_input.diagnosis;
    const pinCases: readonly {
      readonly name: string;
      readonly mutate: (
        diagnosis: DecisionEvidenceGrowthDiagnosis,
      ) => DecisionEvidenceGrowthDiagnosis;
    }[] = [
      {
        name: "tenant",
        mutate: (diagnosis) => ({
          ...diagnosis,
          evidence_pins: { ...diagnosis.evidence_pins, tenant_id: crypto.randomUUID() },
        }),
      },
      {
        name: "business",
        mutate: (diagnosis) => ({
          ...diagnosis,
          evidence_pins: { ...diagnosis.evidence_pins, business_id: crypto.randomUUID() },
        }),
      },
      {
        name: "Product context",
        mutate: (diagnosis) => ({
          ...diagnosis,
          evidence_pins: { ...diagnosis.evidence_pins, product_context_hash: "7".repeat(64) },
        }),
      },
      {
        name: "Product snapshot",
        mutate: (diagnosis) => ({
          ...diagnosis,
          evidence_pins: {
            ...diagnosis.evidence_pins,
            product_memory_snapshot_hash: "7".repeat(64),
          },
        }),
      },
      {
        name: "Measurement snapshot",
        mutate: (diagnosis) => ({
          ...diagnosis,
          evidence_pins: { ...diagnosis.evidence_pins, measurement_snapshot_hash: "7".repeat(64) },
        }),
      },
      {
        name: "metric versions",
        mutate: (diagnosis) => ({
          ...diagnosis,
          evidence_pins: { ...diagnosis.evidence_pins, definition_versions: [] },
        }),
      },
      {
        name: "quality assessments",
        mutate: (diagnosis) => ({
          ...diagnosis,
          evidence_pins: { ...diagnosis.evidence_pins, quality_assessments: [] },
        }),
      },
      {
        name: "Professional release",
        mutate: (diagnosis) => ({
          ...diagnosis,
          evidence_pins: {
            ...diagnosis.evidence_pins,
            professional_release_hash: "7".repeat(64),
          },
        }),
      },
      {
        name: "route hash",
        mutate: (diagnosis) => ({
          ...diagnosis,
          evidence_pins: {
            ...diagnosis.evidence_pins,
            professional_route_plan_hash: "7".repeat(64),
          },
        }),
      },
      {
        name: "diagnosis hash",
        mutate: (diagnosis) => ({
          ...diagnosis,
          diagnosis: { ...diagnosis.diagnosis, diagnosis_hash: "7".repeat(64) },
        }),
      },
    ];

    for (const pinCase of pinCases) {
      const proposeCandidates = vi.fn();
      const persistDraft = vi.fn();
      const orchestrator = createReadOnlyClosedLoopV1Orchestrator({
        buildDecisionContext: async () => fixture.planner_input.decision_context,
        diagnose: async () => pinCase.mutate(baseDiagnosis),
        proposeCandidates,
        persistDraft,
      });
      await expect(
        orchestrator.run(orchestratorInput(fixture.planner_input.decision_context)),
        pinCase.name,
      ).rejects.toThrow(/integrity|pins diverged/u);
      expect(proposeCandidates, pinCase.name).not.toHaveBeenCalled();
      expect(persistDraft, pinCase.name).not.toHaveBeenCalled();
    }
  });

  it("rejects a Decision Context whose contents no longer match its bundle hash", async () => {
    const fixture = makePlannerV2Input(22);
    const tamperedBundle: DecisionEvidenceBundle = {
      ...fixture.planner_input.decision_context,
      product: {
        ...fixture.planner_input.decision_context.product,
        product_context_hash: "7".repeat(64),
      },
    };
    const proposeCandidates = vi.fn();
    const orchestrator = createReadOnlyClosedLoopV1Orchestrator({
      buildDecisionContext: async () => tamperedBundle,
      diagnose: async () => fixture.planner_input.diagnosis,
      proposeCandidates,
      persistDraft: vi.fn(),
    });

    await expect(orchestrator.run(orchestratorInput(tamperedBundle))).rejects.toThrow(
      /Context hash verification/u,
    );
    expect(proposeCandidates).not.toHaveBeenCalled();
  });

  it("blocks an ineligible proposal, records its reasons, and performs no Ledger write", async () => {
    const fixture = makePlannerV2Input(23);
    const persistDraft = vi.fn();
    const report = vi.fn(async () => null);
    const orchestrator = createReadOnlyClosedLoopV1Orchestrator({
      buildDecisionContext: async () => fixture.planner_input.decision_context,
      diagnose: async () => fixture.planner_input.diagnosis,
      proposeCandidates: async () => ({
        candidates: fixture.planner_input.candidates,
        reviews: fixture.reviews.map((review) => ({ ...review, quality_gate: "FAIL" as const })),
      }),
      persistDraft,
      operationalReporter: { report },
    });

    const result = await orchestrator.run(
      orchestratorInput(fixture.planner_input.decision_context),
    );

    expect(result.status).toBe("BLOCKED");
    expect(result.ledger_experiment_id).toBeNull();
    expect(result.audit_trace.blockers_applied[0]?.reason_codes).toContain("QUALITY_GATE_NOT_PASS");
    expect(persistDraft).not.toHaveBeenCalled();
    expect(report).toHaveBeenCalledWith(
      expect.objectContaining({
        stage: "PLAN",
        signal: expect.objectContaining({ status: "BLOCKED" }),
      }),
    );
  });

  it("rejects caller attempts to widen the server-owned freshness policy", async () => {
    const fixture = makePlannerV2Input(25);
    const buildDecisionContext = vi.fn();
    const orchestrator = createReadOnlyClosedLoopV1Orchestrator({
      buildDecisionContext,
      proposeCandidates: vi.fn(),
      persistDraft: vi.fn(),
    });
    const input = orchestratorInput(fixture.planner_input.decision_context);

    await expect(
      orchestrator.run({
        ...input,
        freshness_policy: {
          maximum_context_age_hours: 1_000_000,
          maximum_knowledge_age_hours: 1_000_000,
        },
      }),
    ).rejects.toThrow();
    expect(buildDecisionContext).not.toHaveBeenCalled();
  });

  it("re-reads authoritative evidence and refuses a changed context before persistence", async () => {
    const fixture = makePlannerV2Input(26);
    const firstBundle = fixture.planner_input.decision_context;
    const changedWithoutProvenance = {
      ...firstBundle,
      product: { ...firstBundle.product, product_context_hash: "6".repeat(64) },
      provenance: {
        included_record_ids: firstBundle.provenance.included_record_ids,
        omission_audit: firstBundle.provenance.omission_audit,
        constructed_at: firstBundle.provenance.constructed_at,
        authority_revision: firstBundle.provenance.authority_revision,
      },
    };
    const changedBundle: DecisionEvidenceBundle = {
      ...changedWithoutProvenance,
      provenance: {
        ...changedWithoutProvenance.provenance,
        bundle_hash: sha256Canonical(changedWithoutProvenance),
      },
    };
    const buildDecisionContext = vi
      .fn()
      .mockResolvedValueOnce(firstBundle)
      .mockResolvedValueOnce(changedBundle);
    const persistDraft = vi.fn();
    const orchestrator = createReadOnlyClosedLoopV1Orchestrator({
      buildDecisionContext,
      diagnose: async () => fixture.planner_input.diagnosis,
      proposeCandidates: async () => ({
        candidates: fixture.planner_input.candidates,
        reviews: fixture.reviews,
      }),
      persistDraft,
    });

    await expect(orchestrator.run(orchestratorInput(firstBundle))).rejects.toThrow(
      /evidence changed before Ledger DRAFT persistence/u,
    );
    expect(buildDecisionContext).toHaveBeenCalledTimes(2);
    expect(persistDraft).not.toHaveBeenCalled();
  });

  it("rejects a DRAFT writer that cannot prove the authoritative precondition was atomic", async () => {
    const fixture = makePlannerV2Input(27);
    const orchestrator = createReadOnlyClosedLoopV1Orchestrator({
      buildDecisionContext: async () => fixture.planner_input.decision_context,
      diagnose: async () => fixture.planner_input.diagnosis,
      proposeCandidates: async () => ({
        candidates: fixture.planner_input.candidates,
        reviews: fixture.reviews,
      }),
      persistDraft: async ({ experiment }) => ({
        experiment,
        atomic_precondition_applied: true,
        checked_precondition_hash: "0".repeat(64),
      }),
    });

    await expect(
      orchestrator.run(orchestratorInput(fixture.planner_input.decision_context)),
    ).rejects.toThrow(/persistence receipt/u);
  });

  it("changes every downstream identity when one upstream Product context hash changes", async () => {
    const first = makePlannerV2Input(24);
    const firstBundle = first.planner_input.decision_context;
    const changedProductHash = "7".repeat(64);
    const provenanceWithoutHash = {
      included_record_ids: firstBundle.provenance.included_record_ids,
      omission_audit: firstBundle.provenance.omission_audit,
      constructed_at: firstBundle.provenance.constructed_at,
      authority_revision: firstBundle.provenance.authority_revision,
    };
    const changedBundleWithoutHash = {
      ...firstBundle,
      product: { ...firstBundle.product, product_context_hash: changedProductHash },
      provenance: provenanceWithoutHash,
    };
    const changedBundle: DecisionEvidenceBundle = {
      ...changedBundleWithoutHash,
      provenance: {
        ...provenanceWithoutHash,
        bundle_hash: sha256Canonical(changedBundleWithoutHash),
      },
    };
    const firstDiagnosis = first.planner_input.diagnosis;
    const changedProjectionHash = sha256Canonical({
      previous: firstDiagnosis.diagnostic_projection_hash,
      decision_context: changedBundle.provenance.bundle_hash,
    });
    const changedDiagnosisWithoutHash = {
      diagnosis_id: `gdv0_${changedProjectionHash.slice(0, 24)}`,
      bundle_hash: changedProjectionHash,
      status: firstDiagnosis.diagnosis.status,
      primary_bottleneck: firstDiagnosis.diagnosis.primary_bottleneck,
      secondary_bottlenecks: firstDiagnosis.diagnosis.secondary_bottlenecks,
      confidence: firstDiagnosis.diagnosis.confidence,
      supporting_evidence_ids: firstDiagnosis.diagnosis.supporting_evidence_ids,
      counterevidence_ids: firstDiagnosis.diagnosis.counterevidence_ids,
      alternative_explanations: firstDiagnosis.diagnosis.alternative_explanations,
      important_unknowns: firstDiagnosis.diagnosis.important_unknowns,
      recommended_next_step: firstDiagnosis.diagnosis.recommended_next_step,
      recommended_experiment_type: firstDiagnosis.diagnosis.recommended_experiment_type,
      prohibited_actions: firstDiagnosis.diagnosis.prohibited_actions,
      stop_conditions: firstDiagnosis.diagnosis.stop_conditions,
    };
    const changedDiagnosis: DecisionEvidenceGrowthDiagnosis = deepFreeze({
      ...firstDiagnosis,
      diagnostic_projection_hash: changedProjectionHash,
      evidence_pins: {
        ...firstDiagnosis.evidence_pins,
        decision_evidence_bundle_hash: changedBundle.provenance.bundle_hash,
        product_context_hash: changedProductHash,
      },
      diagnosis: {
        ...changedDiagnosisWithoutHash,
        diagnosis_hash: sha256Canonical(changedDiagnosisWithoutHash),
      },
    });
    const changedCandidates = first.planner_input.candidates.map((candidate) => ({
      ...candidate,
      hypothesis: {
        ...candidate.hypothesis,
        rationale_evidence_refs: candidate.hypothesis.rationale_evidence_refs.map((reference) =>
          reference === firstDiagnosis.diagnosis.diagnosis_id
            ? changedDiagnosis.diagnosis.diagnosis_id
            : reference,
        ),
      },
    }));

    async function run(input: {
      readonly bundle: DecisionEvidenceBundle;
      readonly diagnosis: DecisionEvidenceGrowthDiagnosis;
      readonly candidates: typeof changedCandidates;
    }) {
      return createReadOnlyClosedLoopV1Orchestrator({
        buildDecisionContext: async () => input.bundle,
        diagnose: async () => input.diagnosis,
        proposeCandidates: async () => ({ candidates: input.candidates, reviews: first.reviews }),
        persistDraft: async ({ experiment, precondition }) => ({
          experiment,
          atomic_precondition_applied: true,
          checked_precondition_hash: precondition.precondition_hash,
        }),
      }).run(orchestratorInput(input.bundle));
    }

    const firstResult = await run({
      bundle: firstBundle,
      diagnosis: firstDiagnosis,
      candidates: first.planner_input.candidates,
    });
    const changedResult = await run({
      bundle: changedBundle,
      diagnosis: changedDiagnosis,
      candidates: changedCandidates,
    });

    expect(changedResult.decision_evidence_bundle_hash).not.toBe(
      firstResult.decision_evidence_bundle_hash,
    );
    expect(changedResult.diagnosis_hash).not.toBe(firstResult.diagnosis_hash);
    expect(changedResult.planner_plan_hash).not.toBe(firstResult.planner_plan_hash);
    expect(changedResult.ledger_definition_hash).not.toBe(firstResult.ledger_definition_hash);
    expect(changedResult.audit_trace.trace_hash).not.toBe(firstResult.audit_trace.trace_hash);
    expect(changedResult.result_hash).not.toBe(firstResult.result_hash);
  });
});
