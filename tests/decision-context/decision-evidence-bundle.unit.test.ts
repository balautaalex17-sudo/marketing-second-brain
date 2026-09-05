import { describe, expect, it } from "vitest";

import { createDecisionEvidenceBuilder } from "../../lib/decision-context/v0/builder";
import { determineRequestedUseEligibility } from "../../lib/decision-context/v0/quality";

import {
  baseInput,
  factId,
  makeMeasurement,
  makePorts,
  makeProductContext,
  metricDefinitionId,
  priorId,
} from "./fixtures";

describe("decision evidence bundle quality and precedence", () => {
  it("returns explicit NEEDS_MEASUREMENT instead of inventing data", async () => {
    const calls: string[] = [];
    const bundle = await createDecisionEvidenceBuilder(
      makePorts({ measurement: null, calls }),
    ).build({
      ...baseInput,
      measurementSnapshotId: undefined,
    });

    expect(calls).toEqual(["authenticate", "access", "product"]);
    expect(bundle.measurement.snapshot_id).toBeNull();
    expect(bundle.measurement.metrics).toEqual([]);
    expect(bundle.measurement.allowed_uses).toEqual([]);
    expect(bundle.measurement.blocked_uses).toEqual(["RETENTION_ANALYSIS", "REVENUE_ANALYSIS"]);
    expect(bundle.measurement.blocking_reasons).toEqual([
      { use: "RETENTION_ANALYSIS", code: "NEEDS_MEASUREMENT", source: "BRIDGE_POLICY" },
      { use: "REVENUE_ANALYSIS", code: "NEEDS_MEASUREMENT", source: "BRIDGE_POLICY" },
    ]);
  });

  it("blocks diagnosis when tracking is broken", async () => {
    const bundle = await createDecisionEvidenceBuilder(
      makePorts({ measurement: makeMeasurement({ sourceHealth: "BROKEN" }) }),
    ).build({
      ...baseInput,
      requestedUses: ["GROWTH_DIAGNOSIS", "REVENUE_ANALYSIS"],
    });

    expect(bundle.measurement.blocked_uses).toContain("GROWTH_DIAGNOSIS");
    expect(bundle.measurement.blocking_reasons).toContainEqual({
      use: "GROWTH_DIAGNOSIS",
      code: "TRACKING_BROKEN",
      source: "BRIDGE_POLICY",
    });
    expect(bundle.product.conflicts.map((entry) => entry.type)).toContain(
      "MEASUREMENT_SOURCE_CONFLICT",
    );
  });

  it("does not let per-use flags override an overall failed quality assessment", () => {
    const current = makeMeasurement();
    const measurement = {
      ...current,
      quality_assessment: {
        ...current.quality_assessment,
        status: "FAIL" as const,
        use_eligibility: {
          EXPERIMENT_ANALYSIS: "ELIGIBLE",
          GROWTH_DIAGNOSIS: "ELIGIBLE",
        },
      },
    };

    const decision = determineRequestedUseEligibility(
      ["EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS"],
      measurement,
    );

    expect(decision.allowed).toEqual([]);
    expect(decision.reasons).toContainEqual({
      use: "GROWTH_DIAGNOSIS",
      code: "MEASUREMENT_QUALITY_FAIL",
      source: "MEASUREMENT_M1",
    });
  });

  it("blocks consequential comparison when the snapshot is not comparable", () => {
    const current = makeMeasurement();
    const measurement = {
      ...current,
      quality_assessment: {
        ...current.quality_assessment,
        comparability: "NOT_COMPARABLE" as const,
        use_eligibility: {
          EXPERIMENT_ANALYSIS: "ELIGIBLE",
          GROWTH_DIAGNOSIS: "ELIGIBLE",
          PERIOD_COMPARISON: "ELIGIBLE",
        },
      },
    };

    const decision = determineRequestedUseEligibility(
      ["EXPERIMENT_ANALYSIS", "GROWTH_DIAGNOSIS", "PERIOD_COMPARISON"],
      measurement,
    );

    expect(decision.allowed).toEqual([]);
    expect(decision.reasons.map((reason) => reason.code)).toContain("MEASUREMENT_NOT_COMPARABLE");
  });

  it("blocks incomplete economics while preserving eligible revenue", async () => {
    const bundle = await createDecisionEvidenceBuilder(
      makePorts({
        measurement: makeMeasurement({
          coverageStatus: "PARTIAL",
          missingCosts: ["AD_SPEND"],
        }),
      }),
    ).build({
      ...baseInput,
      requestedUses: ["CONTRIBUTION_MARGIN_ANALYSIS", "REVENUE_ANALYSIS", "UNIT_ECONOMICS"],
    });

    expect(bundle.measurement.allowed_uses).toEqual(["REVENUE_ANALYSIS"]);
    expect(bundle.measurement.blocked_uses).toEqual([
      "CONTRIBUTION_MARGIN_ANALYSIS",
      "UNIT_ECONOMICS",
    ]);
    expect(bundle.measurement.blocking_reasons).toContainEqual({
      use: "UNIT_ECONOMICS",
      code: "COST_INCOMPLETE",
      source: "BRIDGE_POLICY",
    });
  });

  it("uses M1 latest-row ordering instead of letting old quality records poison the snapshot", () => {
    const current = makeMeasurement();
    const measurement = {
      ...current,
      source_watermarks: [
        {
          ...current.source_watermarks[0],
          id: "10000000-0000-4000-8000-000000000094",
          source_health: "BROKEN",
          source_status: "STALE",
          captured_at: "2026-08-29T10:00:00+00:00",
          created_at: "2026-08-29T10:00:00+00:00",
        },
        ...current.source_watermarks,
      ],
      financial_coverage: [
        {
          ...current.financial_coverage[0],
          id: "10000000-0000-4000-8000-000000000095",
          status: "PARTIAL",
          missing_cost_categories: ["AD_SPEND"],
          evaluated_at: "2026-08-29T10:00:00+00:00",
          created_at: "2026-08-29T10:00:00+00:00",
        },
        ...current.financial_coverage,
      ],
    };

    const decision = determineRequestedUseEligibility(
      ["REVENUE_ANALYSIS", "UNIT_ECONOMICS"],
      measurement,
    );

    expect(decision.blocked).toEqual([]);
    expect(decision.allowed).toEqual(["REVENUE_ANALYSIS", "UNIT_ECONOMICS"]);
  });

  it("blocks identity-dependent retention and LTV but not aggregate revenue", async () => {
    const measurement = makeMeasurement({
      issues: [
        {
          code: "IDENTITY_CONFLICT",
          severity: "ERROR",
          affectedUses: ["RETENTION_ANALYSIS", "LTV_ANALYSIS"],
        },
      ],
    });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ measurement })).build({
      ...baseInput,
      requestedUses: ["LTV_ANALYSIS", "RETENTION_ANALYSIS", "REVENUE_ANALYSIS"],
    });

    expect(bundle.measurement.allowed_uses).toEqual(["REVENUE_ANALYSIS"]);
    expect(bundle.measurement.blocked_uses).toEqual(["LTV_ANALYSIS", "RETENTION_ANALYSIS"]);
  });

  it("blocks period comparison on definition drift", async () => {
    const measurement = makeMeasurement({
      issues: [
        {
          code: "DEFINITION_CHANGED",
          severity: "ERROR",
          affectedUses: ["PERIOD_COMPARISON"],
          recordIds: [metricDefinitionId],
        },
      ],
    });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ measurement })).build({
      ...baseInput,
      requestedUses: ["PERIOD_COMPARISON", "REVENUE_ANALYSIS"],
    });

    expect(bundle.measurement.blocked_uses).toEqual(["PERIOD_COMPARISON"]);
    expect(bundle.product.conflicts.map((entry) => entry.type)).toContain("DEFINITION_CONFLICT");
  });

  it("blocks retention conclusions for an incomplete cohort window", async () => {
    const measurement = makeMeasurement({
      issues: [
        {
          code: "WINDOW_INCOMPLETE",
          definitionType: "RETENTION",
          severity: "ERROR",
          affectedUses: ["RETENTION_ANALYSIS"],
        },
      ],
    });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ measurement })).build({
      ...baseInput,
      requestedUses: ["RETENTION_ANALYSIS", "REVENUE_ANALYSIS"],
    });

    expect(bundle.measurement.blocked_uses).toEqual(["RETENTION_ANALYSIS"]);
    expect(bundle.measurement.allowed_uses).toEqual(["REVENUE_ANALYSIS"]);
  });

  it("surfaces Product and Measurement disagreement without reconciling it", async () => {
    const product = makeProductContext({
      facts: [
        {
          record_id: factId,
          key: "revenue",
          value: "9000",
          authority: "VERIFIED_FIRST_PARTY",
          importance: "CRITICAL",
        },
      ],
    });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ product })).build(baseInput);

    expect(bundle.product.verified_facts[0].value).toBe("9000");
    expect(bundle.measurement.metrics[0].observed_value).toEqual({
      amount_minor: "5000",
      currency: "EUR",
    });
    expect(bundle.product.conflicts.map((entry) => entry.type)).toContain(
      "PRODUCT_MEASUREMENT_CONFLICT",
    );
  });

  it("keeps private evidence authoritative over a conflicting Professional prior", async () => {
    const product = makeProductContext({
      priors: [
        {
          record_id: priorId,
          kind: "PROFESSIONAL_PRIOR",
          key: "revenue",
          value: "999999",
        },
      ],
    });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ product })).build(baseInput);

    expect(bundle.product.verified_facts[0].value).toBe("5000");
    expect(bundle.professional.priors[0].value).toBe("999999");
    expect(bundle.product.conflicts.map((entry) => entry.type)).toContain(
      "PROFESSIONAL_PRIOR_CONFLICT",
    );
    expect(bundle.precedence_policy).toBe(
      "VERIFIED_FIRST_PARTY_THEN_HYPOTHESIS_THEN_PROFESSIONAL_PRIOR",
    );
  });

  it("never replaces an observed outcome with an attribution claim", async () => {
    const measurement = makeMeasurement({ attributionClaim: true });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ measurement })).build(baseInput);

    expect(measurement.attribution_claims).toHaveLength(1);
    expect(bundle.measurement.attribution_claims).toEqual(measurement.attribution_claims);
    expect(bundle.measurement.metrics[0].observed_value).toEqual({
      amount_minor: "5000",
      currency: "EUR",
    });
    expect(bundle.measurement.metrics[0].observation_record_ids).toEqual([
      measurement.attribution_claims[0].outcome_record_id,
    ]);
  });

  it("blocks known tracking and cost issues even when affectedUses is absent", async () => {
    const measurement = makeMeasurement({
      issues: [
        { code: "TRACKING_BROKEN", severity: "ERROR" },
        { code: "COST_INCOMPLETE", severity: "ERROR" },
      ],
    });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ measurement })).build({
      ...baseInput,
      requestedUses: ["GROWTH_DIAGNOSIS", "REVENUE_ANALYSIS", "UNIT_ECONOMICS"],
    });

    expect(bundle.measurement.blocked_uses).toEqual([
      "GROWTH_DIAGNOSIS",
      "REVENUE_ANALYSIS",
      "UNIT_ECONOMICS",
    ]);
    expect(bundle.measurement.blocking_reasons).toContainEqual({
      use: "UNIT_ECONOMICS",
      code: "COST_INCOMPLETE",
      source: "BRIDGE_POLICY",
    });
  });

  it("surfaces tracking failure, incomplete economics, and definition incompatibility variants", async () => {
    const measurement = makeMeasurement({
      issues: [
        { code: "TRACKING_FAILURE", severity: "ERROR" },
        { code: "FINANCIAL_COVERAGE_INCOMPLETE", severity: "ERROR" },
        { code: "DEFINITION_INCOMPATIBLE", severity: "ERROR" },
      ],
    });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ measurement })).build({
      ...baseInput,
      requestedUses: ["FUNNEL_ANALYSIS", "PERIOD_COMPARISON", "REVENUE_ANALYSIS", "UNIT_ECONOMICS"],
    });

    expect(bundle.measurement.blocked_uses).toEqual([
      "FUNNEL_ANALYSIS",
      "PERIOD_COMPARISON",
      "REVENUE_ANALYSIS",
      "UNIT_ECONOMICS",
    ]);
    expect(bundle.measurement.blocking_reasons).toContainEqual({
      use: "UNIT_ECONOMICS",
      code: "FINANCIAL_COVERAGE_INCOMPLETE",
      source: "BRIDGE_POLICY",
    });
    expect(bundle.product.conflicts.map((entry) => entry.type)).toContain("DEFINITION_CONFLICT");
  });

  it("blocks an unscoped error instead of guessing which use is safe", async () => {
    const measurement = makeMeasurement({
      issues: [{ code: "FUTURE_M1_ERROR", severity: "ERROR" }],
    });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ measurement })).build(baseInput);

    expect(bundle.measurement.allowed_uses).toEqual([]);
    expect(bundle.measurement.blocking_reasons).toContainEqual({
      use: "REVENUE_ANALYSIS",
      code: "UNSCOPED_FUTURE_M1_ERROR",
      source: "BRIDGE_POLICY",
    });
  });

  it("blocks attribution reporting when the claim outcome is not in the exact snapshot", async () => {
    const measurement = makeMeasurement({
      attributionClaim: true,
      attributionOutcomeRecordId: "10000000-0000-4000-8000-000000000099",
    });
    const bundle = await createDecisionEvidenceBuilder(makePorts({ measurement })).build({
      ...baseInput,
      requestedUses: ["ATTRIBUTION_REPORTING", "REVENUE_ANALYSIS"],
    });

    expect(bundle.measurement.allowed_uses).toEqual(["REVENUE_ANALYSIS"]);
    expect(bundle.measurement.blocking_reasons).toContainEqual({
      use: "ATTRIBUTION_REPORTING",
      code: "ATTRIBUTION_OUTCOME_NOT_PINNED",
      source: "BRIDGE_POLICY",
    });
  });

  it("rejects duplicate Professional record IDs with different values", async () => {
    const product = makeProductContext({
      professional_conflicts: [
        { relationship_id: "MC-REL-1", kind: "CONTRADICTS", value: "A" },
        { relationship_id: "MC-REL-1", kind: "CONTRADICTS", value: "B" },
      ],
    });

    await expect(
      createDecisionEvidenceBuilder(makePorts({ product })).build(baseInput),
    ).rejects.toMatchObject({
      code: "EVIDENCE_RECORD_ID_CONFLICT",
    });
  });

  it("produces the same bundle hash for identical evidence", async () => {
    const first = await createDecisionEvidenceBuilder(makePorts()).build(baseInput);
    const second = await createDecisionEvidenceBuilder(makePorts()).build(baseInput);

    expect(second.provenance.bundle_hash).toBe(first.provenance.bundle_hash);
  });

  it("changes the bundle hash when Product context changes", async () => {
    const first = await createDecisionEvidenceBuilder(makePorts()).build(baseInput);
    const changedProduct = makeProductContext({
      product_context_hash: "a".repeat(64),
      product_memory_snapshot_hash: "b".repeat(64),
    });
    const second = await createDecisionEvidenceBuilder(
      makePorts({ product: changedProduct }),
    ).build(baseInput);

    expect(second.provenance.bundle_hash).not.toBe(first.provenance.bundle_hash);
  });

  it("preserves the frozen Professional evidence hash in bundle identity", async () => {
    const first = await createDecisionEvidenceBuilder(makePorts()).build(baseInput);
    const evidenceHash = "c".repeat(64);
    const second = await createDecisionEvidenceBuilder(
      makePorts({ product: makeProductContext({ professional_evidence_hash: evidenceHash }) }),
    ).build(baseInput);

    expect(second.professional.evidence_hash).toBe(evidenceHash);
    expect(second.provenance.bundle_hash).not.toBe(first.provenance.bundle_hash);
  });

  it("changes the bundle hash when the exact Measurement snapshot changes", async () => {
    const first = await createDecisionEvidenceBuilder(makePorts()).build(baseInput);
    const changedMeasurement = makeMeasurement({ eventHash: "d".repeat(64) });
    const second = await createDecisionEvidenceBuilder(
      makePorts({ measurement: changedMeasurement }),
    ).build(baseInput);

    expect(second.measurement.snapshot_hash).not.toBe(first.measurement.snapshot_hash);
    expect(second.provenance.bundle_hash).not.toBe(first.provenance.bundle_hash);
  });

  it("keeps omission audit deterministic and sorted", async () => {
    const first = await createDecisionEvidenceBuilder(makePorts()).build(baseInput);
    const second = await createDecisionEvidenceBuilder(makePorts()).build(baseInput);

    expect(second.provenance.omission_audit).toEqual(first.provenance.omission_audit);
    expect(first.provenance.omission_audit.map((entry) => entry.record_id)).toEqual([
      "MEASUREMENT-OPTIONAL-1",
      "MEASUREMENT-OPTIONAL-2",
      "OPTIONAL-1",
      "OPTIONAL-2",
    ]);
  });

  it("omits a one-sided business conflict instead of treating its envelope as evidence", async () => {
    const envelopeId = "BUSINESS-CONFLICT-ENVELOPE-ONE-SIDED";
    const bundle = await createDecisionEvidenceBuilder(
      makePorts({
        product: makeProductContext({
          productConflicts: [
            {
              record_id: envelopeId,
              conflict_id: "BUSINESS-CONFLICT-ALIAS-ONE-SIDED",
              kind: "BUSINESS_EVIDENCE_CONFLICT",
              record_ids: ["BUSINESS-SIDE-A", envelopeId],
              summary: "Only one underlying side is identified.",
            },
          ],
        }),
      }),
    ).build(baseInput);

    expect(bundle.product.conflicts).toEqual([]);
  });

  it("normalizes a valid business conflict to two distinct underlying side IDs", async () => {
    const envelopeId = "BUSINESS-CONFLICT-ENVELOPE-TWO-SIDED";
    const envelopeAlias = "BUSINESS-CONFLICT-ALIAS-TWO-SIDED";
    const bundle = await createDecisionEvidenceBuilder(
      makePorts({
        product: makeProductContext({
          productConflicts: [
            {
              record_id: envelopeId,
              conflict_id: envelopeAlias,
              kind: "BUSINESS_EVIDENCE_CONFLICT",
              record_ids: [
                "BUSINESS-SIDE-B",
                envelopeId,
                "BUSINESS-SIDE-A",
                "BUSINESS-SIDE-A",
                envelopeAlias,
              ],
              summary: "Two authoritative business evidence sides disagree.",
            },
          ],
        }),
      }),
    ).build(baseInput);

    expect(bundle.product.conflicts).toHaveLength(1);
    expect(bundle.product.conflicts[0]).toMatchObject({
      type: "BUSINESS_EVIDENCE_CONFLICT",
      record_ids: ["BUSINESS-SIDE-A", "BUSINESS-SIDE-B"],
    });
  });

  it("retains mandatory evidence and exposes no diagnosis, writes, or actions", async () => {
    const bundle = await createDecisionEvidenceBuilder(makePorts()).build(baseInput);

    expect(bundle.product.directives.map((record) => record.record_id)).toContain("DIR-1");
    expect(bundle.product.unknowns.map((record) => record.record_id)).toContain("UNKNOWN-1");
    expect(bundle.professional.contradictions).toHaveLength(1);
    expect(bundle.read_only).toBe(true);
    expect(bundle.immutable).toBe(true);
    expect(bundle.diagnosis_added).toBe(false);
    expect(bundle.actions_enabled).toBe(false);
    expect(Object.isFrozen(bundle)).toBe(true);
  });
});
