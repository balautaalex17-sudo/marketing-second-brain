import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { createDecisionEvidenceBuilder } from "../../lib/decision-context/v0/builder";
import { sha256Canonical } from "../../lib/decision-context/v0/canonical";
import type {
  DecisionEvidenceBundle,
  EvidenceRecord,
  LoadedMeasurementSnapshot,
  MeasurementDefinitionVersion,
  MeasurementSnapshotRecord,
  ProductDecisionContext,
  RequestedUse,
} from "../../lib/decision-context/v0/contract";
import { calculateMeasurementSnapshotHash } from "../../lib/decision-context/v0/integrity";
import { verifyGrowthDiagnosis } from "../../lib/growth-diagnostician/v0";
import {
  GROWTH_BUSINESS_MODEL_FACT_KEY,
  GROWTH_CUSTOMER_RESEARCH_FACT_KEY,
  GROWTH_DIAGNOSTIC_SIGNAL_FACT_KEY,
  GrowthDiagnosisIntegrationError,
  projectDecisionEvidenceBundleForGrowthDiagnosis,
  verifyDecisionEvidenceBundleForDiagnosis,
  type GrowthDiagnosticSignalFactValue,
} from "../../lib/growth-diagnostician/v0/integration";
import {
  baseInput,
  makeMeasurement,
  makePorts,
  makeProductContext,
  snapshotId,
} from "../decision-context/fixtures";

const activationDefinition: MeasurementDefinitionVersion = {
  record_kind: "METRIC_DEFINITION",
  id: "30000000-0000-4000-8000-000000000001",
  version: 1,
  hash: "a".repeat(64),
  key: "activation",
  kind: "ACTIVATION",
  status: "APPROVED",
  effective_from: "2026-08-01T00:00:00+00:00",
  effective_until: null,
};

const retentionDefinition: MeasurementDefinitionVersion = {
  record_kind: "METRIC_DEFINITION",
  id: "30000000-0000-4000-8000-000000000002",
  version: 1,
  hash: "b".repeat(64),
  key: "retention",
  kind: "RETENTION",
  status: "APPROVED",
  effective_from: "2026-08-01T00:00:00+00:00",
  effective_until: null,
  cohort_window: { windowDays: 1 },
};

const marginDefinition: MeasurementDefinitionVersion = {
  record_kind: "METRIC_DEFINITION",
  id: "30000000-0000-4000-8000-000000000003",
  version: 1,
  hash: "c".repeat(64),
  key: "contribution_margin",
  kind: "CONTRIBUTION_MARGIN",
  status: "APPROVED",
  effective_from: "2026-08-01T00:00:00+00:00",
  effective_until: null,
  included_cost_categories: ["AD_SPEND", "REFUNDS", "FEES"],
  reporting_currency: "EUR",
};

const allUses: readonly RequestedUse[] = [
  "ACTIVATION_ANALYSIS",
  "ATTRIBUTION_REPORTING",
  "CONTRIBUTION_MARGIN_ANALYSIS",
  "EXPERIMENT_ANALYSIS",
  "FUNNEL_ANALYSIS",
  "GROWTH_DIAGNOSIS",
  "LTV_ANALYSIS",
  "PERIOD_COMPARISON",
  "RETENTION_ANALYSIS",
  "REVENUE_ANALYSIS",
  "UNIT_ECONOMICS",
];

function businessModelFact(id = "BUSINESS-MODEL-1", businessModel = "SAAS"): EvidenceRecord {
  return {
    record_id: id,
    key: GROWTH_BUSINESS_MODEL_FACT_KEY,
    state: "FACT",
    authority: "VERIFIED_FIRST_PARTY",
    value: {
      schema_version: "growth-business-model.v0.1",
      business_model: businessModel,
    },
  };
}

function signalFact(
  id: string,
  value: Omit<GrowthDiagnosticSignalFactValue, "schema_version">,
): EvidenceRecord {
  return {
    record_id: id,
    key: GROWTH_DIAGNOSTIC_SIGNAL_FACT_KEY,
    state: "FACT",
    authority: "VERIFIED_FIRST_PARTY",
    value: { schema_version: "growth-diagnostic-signal.v0.1", ...value },
  };
}

function customerResearchFact(status: "SUFFICIENT" | "LIMITED" = "SUFFICIENT"): EvidenceRecord {
  return {
    record_id: "CUSTOMER-RESEARCH-1",
    key: GROWTH_CUSTOMER_RESEARCH_FACT_KEY,
    state: "FACT",
    authority: "VERIFIED_FIRST_PARTY",
    value: {
      schema_version: "growth-customer-research.v0.1",
      status,
      source_quality: "HIGH",
    },
  };
}

const commonSignal = {
  source_quality: "HIGH" as const,
  evidence_authority: "VERIFIED_BUSINESS_FACT" as const,
  causal_strength: "CORRELATIONAL" as const,
  sample_size: { observed: 500, minimum_required: 100 },
};

function withGrowthDefinitions(base: LoadedMeasurementSnapshot): LoadedMeasurementSnapshot {
  const definitions = [
    ...base.definition_versions,
    activationDefinition,
    retentionDefinition,
    marginDefinition,
  ];
  const definitionRefs = definitions.map((definition) => ({
    id: definition.id,
    version: definition.version,
    hash: definition.hash,
  }));
  const snapshotWithoutHash = {
    ...base.snapshot,
    definition_refs: definitionRefs,
    content_hash: "0".repeat(64),
  };
  const snapshot = {
    ...snapshotWithoutHash,
    content_hash: calculateMeasurementSnapshotHash(snapshotWithoutHash, base.quality_assessment),
  };
  const definitionRecords: MeasurementSnapshotRecord[] = definitions.map((definition, index) => ({
    id: `30000000-0000-4000-8000-${String(index + 100).padStart(12, "0")}`,
    tenant_id: snapshot.tenant_id,
    business_id: snapshot.business_id,
    snapshot_id: snapshot.id,
    record_kind: "METRIC_DEFINITION",
    record_id: definition.id,
    record_version: definition.version,
    record_hash: definition.hash,
    record_order: index + 1,
    created_at: "2026-08-30T10:01:00+00:00",
  }));
  const records = [
    ...base.snapshot_records.filter((record) => record.record_kind !== "METRIC_DEFINITION"),
    ...definitionRecords,
  ];
  const exactHashes = new Map(
    base.database_record_hashes.map((record) => [
      `${record.record_kind}|${record.record_id}`,
      record,
    ]),
  );
  const databaseRecordHashes = records.map((record) => {
    const exact = exactHashes.get(`${record.record_kind}|${record.record_id}`);
    let amountMinor: string | null = null;
    if (record.record_kind === "FINANCIAL_ENTRY") {
      if (typeof exact?.amount_minor !== "string") {
        throw new Error(`Missing exact amount_minor for ${record.record_id}.`);
      }
      amountMinor = exact.amount_minor;
    }
    return {
      record_kind: record.record_kind,
      record_id: record.record_id,
      record_hash: record.record_hash,
      amount_minor: amountMinor,
    };
  });
  return {
    ...base,
    snapshot,
    snapshot_records: records,
    database_record_hashes: databaseRecordHashes,
    definition_versions: definitions,
    financial_coverage: base.financial_coverage.map((coverage) => ({
      ...coverage,
      metric_definition_id: marginDefinition.id,
      metric_definition_version: marginDefinition.version,
      included_cost_categories: ["AD_SPEND", "REFUNDS", "FEES"],
    })),
  };
}

function productContext(input: {
  facts: readonly EvidenceRecord[];
  unknowns?: readonly EvidenceRecord[];
  directives?: readonly EvidenceRecord[];
  conflicts?: readonly EvidenceRecord[];
}): ProductDecisionContext {
  const base = makeProductContext({
    facts: input.facts,
    productConflicts: input.conflicts ?? [],
  });
  return {
    ...base,
    product_context_hash: sha256Canonical({ facts: input.facts, context: "growth-diagnosis" }),
    product_memory_snapshot_hash: sha256Canonical({
      facts: input.facts,
      memory: "growth-diagnosis",
    }),
    included_record_ids: input.facts.map((fact) => String(fact.record_id)),
    partitions: {
      ...base.partitions,
      facts: input.facts,
      hypotheses: [],
      unknowns: input.unknowns ?? [],
      directives: input.directives ?? [],
      conflicts: input.conflicts ?? [],
    },
  };
}

async function buildGrowthBundle(
  input: {
    facts?: readonly EvidenceRecord[];
    unknowns?: readonly EvidenceRecord[];
    directives?: readonly EvidenceRecord[];
    conflicts?: readonly EvidenceRecord[];
    measurement?: LoadedMeasurementSnapshot | null;
    withSnapshot?: boolean;
    requestedUses?: readonly RequestedUse[];
    clock?: string;
  } = {},
): Promise<DecisionEvidenceBundle> {
  const facts = input.facts ?? [businessModelFact()];
  const product = productContext({
    facts,
    unknowns: input.unknowns,
    directives: input.directives,
    conflicts: input.conflicts,
  });
  const measurement =
    input.measurement === undefined
      ? withGrowthDefinitions(makeMeasurement())
      : input.measurement === null
        ? null
        : withGrowthDefinitions(input.measurement);
  const ports = makePorts({ product, measurement });
  const builder = createDecisionEvidenceBuilder({
    ...ports,
    clock: () => input.clock ?? "2026-09-02T12:00:00+00:00",
  });
  return builder.build({
    ...baseInput,
    task: "Diagnose the largest evidence-backed growth bottleneck",
    query: "Use activation, retention, customer quality, and contribution margin",
    requestedUses: [...(input.requestedUses ?? allUses)],
    measurementSnapshotId: input.withSnapshot === false ? null : snapshotId,
  });
}

function diagnose(bundle: DecisionEvidenceBundle) {
  return projectDecisionEvidenceBundleForGrowthDiagnosis(bundle);
}

describe("DecisionEvidenceBundle Growth Diagnostician integration", () => {
  it("maps an explicit business model, fixes the Growth objective, and normalizes offsets to UTC Z", async () => {
    const bundle = await buildGrowthBundle({ facts: [businessModelFact("MODEL-B2B", "B2B")] });
    const result = diagnose(bundle);

    expect(result.business_model).toBe("B2B");
    expect(result.objective).toBe("GROWTH");
    expect(result.evidence_pins.business_model_fact_id).toBe("MODEL-B2B");
    expect(result.analysis_window).toEqual({
      start_at: "2026-08-01T00:00:00.000Z",
      end_at: "2026-08-30T00:00:00.000Z",
      as_of: "2026-09-02T12:00:00.000Z",
    });
  });

  it.each([
    ["missing", [], "BUSINESS_MODEL_FACT_MISSING"],
    ["invalid", [businessModelFact("BAD-MODEL", "UNKNOWN_MODEL")], "BUSINESS_MODEL_FACT_INVALID"],
    [
      "ambiguous",
      [businessModelFact("MODEL-1", "SAAS"), businessModelFact("MODEL-2", "B2B")],
      "BUSINESS_MODEL_FACT_AMBIGUOUS",
    ],
  ])("fails closed for a %s business-model fact", async (_label, facts, code) => {
    const bundle = await buildGrowthBundle({ facts });
    expect(() => diagnose(bundle)).toThrowError(expect.objectContaining({ code }));
  });

  it("diagnoses good signup with poor activation", async () => {
    const bundle = await buildGrowthBundle({
      facts: [
        businessModelFact(),
        signalFact("SIGNAL-SIGNUP", {
          ...commonSignal,
          kind: "SIGNUP_CONVERSION",
          assessment: "STRONG",
        }),
        signalFact("SIGNAL-ACTIVATION", {
          ...commonSignal,
          kind: "ACTIVATION_RATE",
          assessment: "CRITICAL",
        }),
      ],
    });
    const result = diagnose(bundle);

    expect(result.diagnosis.status).toBe("DIAGNOSIS_AVAILABLE");
    expect(result.diagnosis.primary_bottleneck).toBe("ACTIVATION");
    expect(result.diagnosis.prohibited_actions).toContain("SCALE_ACQUISITION");
  });

  it("diagnoses good activation with poor retention only after elapsed maturity", async () => {
    const facts = [
      businessModelFact(),
      signalFact("SIGNAL-ACTIVATION", {
        ...commonSignal,
        kind: "ACTIVATION_RATE",
        assessment: "STRONG",
      }),
      signalFact("SIGNAL-RETENTION", {
        ...commonSignal,
        kind: "RETENTION_RATE",
        assessment: "CRITICAL",
      }),
    ];
    const mature = diagnose(await buildGrowthBundle({ facts, clock: "2026-09-02T12:00:00+00:00" }));
    const immature = diagnose(
      await buildGrowthBundle({ facts, clock: "2026-08-30T12:00:00+00:00" }),
    );

    expect(mature.diagnosis.status).toBe("DIAGNOSIS_AVAILABLE");
    expect(mature.diagnosis.primary_bottleneck).toBe("RETENTION");
    expect(immature.diagnosis.status).toBe("MEASUREMENT_WINDOW_INCOMPLETE");
    expect(immature.diagnosis.primary_bottleneck).not.toBe("RETENTION");
  });

  it("does not produce a retention diagnosis when no Measurement window exists", async () => {
    const bundle = await buildGrowthBundle({
      withSnapshot: false,
      measurement: null,
      facts: [
        businessModelFact(),
        signalFact("SIGNAL-RETENTION", {
          ...commonSignal,
          kind: "RETENTION_RATE",
          assessment: "CRITICAL",
        }),
      ],
    });
    const result = diagnose(bundle);

    expect(result.evidence_pins.measurement_window).toBeNull();
    expect(result.diagnosis.status).not.toBe("DIAGNOSIS_AVAILABLE");
    expect(result.diagnosis.primary_bottleneck).not.toBe("RETENTION");
  });

  it("diagnoses low CAC with poor customer quality only with direct research", async () => {
    const result = diagnose(
      await buildGrowthBundle({
        facts: [
          businessModelFact(),
          customerResearchFact(),
          signalFact("SIGNAL-CAC", {
            ...commonSignal,
            kind: "CUSTOMER_ACQUISITION_COST",
            assessment: "STRONG",
          }),
          signalFact("SIGNAL-CUSTOMER-QUALITY", {
            ...commonSignal,
            kind: "CUSTOMER_QUALITY",
            assessment: "CRITICAL",
          }),
        ],
      }),
    );

    expect(result.diagnosis.status).toBe("DIAGNOSIS_AVAILABLE");
    expect(result.diagnosis.primary_bottleneck).toBe("TRAFFIC_QUALITY");
  });

  it("treats high attributed ROAS as counterevidence, never causality or margin", async () => {
    const result = diagnose(
      await buildGrowthBundle({
        facts: [
          businessModelFact("MODEL-ECOM", "ECOMMERCE"),
          signalFact("SIGNAL-ROAS", {
            ...commonSignal,
            evidence_authority: "PLATFORM_REPORT",
            kind: "PLATFORM_ROAS",
            assessment: "STRONG",
          }),
          signalFact("SIGNAL-MARGIN", {
            ...commonSignal,
            kind: "CONTRIBUTION_MARGIN",
            assessment: "CRITICAL",
            observed_value: -0.2,
            unit: "ratio",
          }),
        ],
      }),
    );

    expect(result.diagnosis.status).toBe("DIAGNOSIS_AVAILABLE");
    expect(result.diagnosis.primary_bottleneck).toBe("MONETIZATION");
    expect(result.diagnosis.counterevidence_ids).toContain("SIGNAL-ROAS");
    expect(result.diagnosis.prohibited_actions).toEqual(
      expect.arrayContaining(["CLAIM_CAUSATION", "SCALE_ACQUISITION"]),
    );
  });

  it("prefers a definition-drift blocker over an activation diagnosis", async () => {
    const measurement = makeMeasurement({
      issues: [
        {
          code: "DEFINITION_DRIFT",
          severity: "ERROR",
          affectedUses: ["GROWTH_DIAGNOSIS"],
          recordIds: [activationDefinition.id],
        },
      ],
    });
    const result = diagnose(
      await buildGrowthBundle({
        measurement,
        facts: [
          businessModelFact(),
          signalFact("SIGNAL-ACTIVATION", {
            ...commonSignal,
            kind: "ACTIVATION_RATE",
            assessment: "CRITICAL",
          }),
        ],
      }),
    );

    expect(result.diagnosis.status).toBe("NEEDS_DEFINITION");
    expect(result.diagnosis.primary_bottleneck).toBe("MEASUREMENT");
  });

  it("prefers incomplete costs over a negative-margin diagnosis", async () => {
    const result = diagnose(
      await buildGrowthBundle({
        measurement: makeMeasurement({ coverageStatus: "PARTIAL", missingCosts: ["FEES"] }),
        facts: [
          businessModelFact(),
          signalFact("SIGNAL-MARGIN", {
            ...commonSignal,
            kind: "CONTRIBUTION_MARGIN",
            assessment: "CRITICAL",
            observed_value: -0.2,
          }),
        ],
      }),
    );

    expect(result.diagnosis.status).toBe("ECONOMICS_UNAVAILABLE");
    expect(result.diagnosis.primary_bottleneck).toBe("UNKNOWN");
  });

  it("requires a declared minimum sample before diagnosing", async () => {
    const result = diagnose(
      await buildGrowthBundle({
        facts: [
          businessModelFact(),
          signalFact("SIGNAL-ACTIVATION", {
            ...commonSignal,
            kind: "ACTIVATION_RATE",
            assessment: "CRITICAL",
            sample_size: { observed: 10, minimum_required: 100 },
          }),
        ],
      }),
    );

    expect(result.diagnosis.status).toBe("NEEDS_MORE_DATA");
    expect(result.diagnosis.primary_bottleneck).toBe("UNKNOWN");
  });

  it("relies on Decision Context to remove envelope aliases before conflict cardinality", async () => {
    const validEnvelope = "PRODUCT-CONFLICT-VALID-ENVELOPE";
    const validBundle = await buildGrowthBundle({
      conflicts: [
        {
          record_id: validEnvelope,
          record_ids: [validEnvelope, "FACT-A", "FACT-B"],
          summary: "Two first-party values disagree.",
        },
      ],
    });
    expect(validBundle.product.conflicts).toHaveLength(1);
    expect(validBundle.product.conflicts[0].record_ids).toEqual(["FACT-A", "FACT-B"]);
    expect(diagnose(validBundle).diagnosis.status).toBe("BUSINESS_EVIDENCE_CONFLICT");

    const oneSidedEnvelope = "PRODUCT-CONFLICT-ONE-SIDED-ENVELOPE";
    const oneSidedBundle = await buildGrowthBundle({
      conflicts: [
        {
          record_id: oneSidedEnvelope,
          record_ids: [oneSidedEnvelope, "FACT-A"],
          summary: "An envelope and only one underlying side are not a conflict.",
        },
      ],
    });
    expect(oneSidedBundle.product.conflicts).toEqual([]);
    expect(diagnose(oneSidedBundle).diagnosis.status).not.toBe("BUSINESS_EVIDENCE_CONFLICT");
  });

  it.each([
    ["unknown", [{ record_id: "UNKNOWN-BLOCKER", key: "retention", blocking: true }], []],
    ["directive", [], [{ record_id: "DIRECTIVE-BLOCKER", key: "no_scale", blocking: true }]],
  ])(
    "fails closed instead of discarding a blocking Product %s",
    async (_kind, unknowns, directives) => {
      const bundle = await buildGrowthBundle({ unknowns, directives });
      expect(() => diagnose(bundle)).toThrowError(
        expect.objectContaining({ code: "BLOCKING_PRODUCT_EVIDENCE_PRESENT" }),
      );
    },
  );

  it("preserves all available authority pins and remains action-disabled", async () => {
    const bundle = await buildGrowthBundle();
    const result = diagnose(bundle);

    expect(result.evidence_pins.decision_evidence_bundle_hash).toBe(bundle.provenance.bundle_hash);
    expect(result.evidence_pins.product_context_hash).toBe(bundle.product.product_context_hash);
    expect(result.evidence_pins.product_memory_snapshot_hash).toBe(
      bundle.product.product_memory_snapshot_hash,
    );
    expect(result.evidence_pins.measurement_snapshot_hash).toBe(bundle.measurement.snapshot_hash);
    expect(result.evidence_pins.quality_assessments).toEqual(
      bundle.measurement.quality_assessments,
    );
    expect(result.evidence_pins.professional_release_hash).toBe(bundle.professional.release_hash);
    expect(result.evidence_pins.professional_evidence_hash).toBe(bundle.professional.evidence_hash);
    expect(result.evidence_pins.professional_route_plan_hash).toBe(
      bundle.professional.route_plan_hash,
    );
    expect(result.advisory_only).toBe(true);
    expect(result.read_only).toBe(true);
    expect(result.actions_enabled).toBe(false);
    expect(result.diagnosis.prohibited_actions).toContain("EXECUTE_MARKETING_ACTION");
    expect(verifyGrowthDiagnosis(result.diagnosis)).toBe(true);
    expect(Object.isFrozen(result)).toBe(true);
  });

  it("rejects a tampered Professional evidence hash without accepting a recomputed self-hash", async () => {
    const bundle = await buildGrowthBundle();
    const tampered = {
      ...bundle,
      professional: { ...bundle.professional, evidence_hash: "f".repeat(64) },
    } as DecisionEvidenceBundle;

    expect(verifyDecisionEvidenceBundleForDiagnosis(tampered)).toBe(false);
    expect(() => diagnose(tampered)).toThrowError(GrowthDiagnosisIntegrationError);
  });

  it("rejects other bundle tampering without accepting a recomputed self-hash", async () => {
    const bundle = await buildGrowthBundle();
    const tampered = {
      ...bundle,
      product: { ...bundle.product, product_context_hash: "f".repeat(64) },
    } as DecisionEvidenceBundle;

    expect(verifyDecisionEvidenceBundleForDiagnosis(tampered)).toBe(false);
    expect(() => diagnose(tampered)).toThrowError(GrowthDiagnosisIntegrationError);
  });

  it("keeps raw bundle projection internal and exposes a server-only authenticated input boundary", () => {
    const serverSource = readFileSync(
      new URL("../../lib/growth-diagnostician/v0/server.ts", import.meta.url),
      "utf8",
    );
    const indexSource = readFileSync(
      new URL("../../lib/growth-diagnostician/v0/index.ts", import.meta.url),
      "utf8",
    );

    expect(serverSource).toContain('import "server-only"');
    expect(serverSource).toContain("createDecisionEvidenceServer");
    expect(serverSource).toContain("buildDecisionEvidenceBundle(input)");
    expect(serverSource).toContain("DecisionEvidenceInput");
    expect(indexSource).not.toContain('export * from "./integration"');
    expect(indexSource).not.toContain('export * from "./server"');
  });

  it("requires GROWTH_DIAGNOSIS to be requested by the real builder", async () => {
    const bundle = await buildGrowthBundle({ requestedUses: ["REVENUE_ANALYSIS"] });
    expect(() => diagnose(bundle)).toThrowError(
      expect.objectContaining({ code: "GROWTH_DIAGNOSIS_USE_NOT_REQUESTED" }),
    );
  });
});
