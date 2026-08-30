import {
  decisionEvidenceBundleV0Schema,
  decisionEvidenceBundleSchemaVersion,
  type BusinessModel,
  type DecisionEvidenceBundleV0,
  type DiagnosticSignal,
  type SignalAssessment,
  type SignalKind,
} from "../../lib/growth-diagnostician/v0";

export interface BenchmarkScenarioInput {
  readonly scenario_id: string;
  readonly family: "MINIMUM_PAIR" | "COVERAGE";
  readonly bundle: DecisionEvidenceBundleV0;
}

export interface MinimumPairDefinition {
  readonly pair_id: string;
  readonly changed_variable: string;
  readonly left_scenario_id: string;
  readonly right_scenario_id: string;
}

const observedAt = "2026-08-29T23:00:00.000Z";

function makeSignal(
  signalId: string,
  kind: SignalKind,
  assessment: SignalAssessment,
  options: {
    readonly evidenceId?: string;
    readonly observed?: number;
    readonly minimumRequired?: number;
    readonly observedValue?: number;
    readonly unit?: string;
    readonly causalStrength?: DiagnosticSignal["causal_strength"];
  } = {},
): DiagnosticSignal {
  return {
    signal_id: signalId,
    kind,
    assessment,
    ...(options.observedValue !== undefined ? { observed_value: options.observedValue } : {}),
    ...(options.unit ? { unit: options.unit } : {}),
    ...(options.observed !== undefined && options.minimumRequired !== undefined
      ? {
          sample_size: {
            observed: options.observed,
            minimum_required: options.minimumRequired,
          },
        }
      : {}),
    evidence_ids: [options.evidenceId ?? "e-signal-primary"],
    causal_strength: options.causalStrength ?? "CORRELATIONAL",
  };
}

function makeBundle(input: {
  readonly bundleId: string;
  readonly businessModel: BusinessModel;
  readonly signals: readonly DiagnosticSignal[];
  readonly mutate?: (bundle: DecisionEvidenceBundleV0) => void;
}): DecisionEvidenceBundleV0 {
  const bundle: DecisionEvidenceBundleV0 = {
    schema_version: decisionEvidenceBundleSchemaVersion,
    bundle_id: input.bundleId,
    tenant_id: "10000000-0000-4000-8000-000000000001",
    business_id: "10000000-0000-4000-8000-000000000002",
    business_model: input.businessModel,
    objective: "GROWTH",
    analysis_window: {
      start_at: "2026-08-01T00:00:00.000Z",
      end_at: "2026-08-29T00:00:00.000Z",
      as_of: "2026-08-30T00:00:00.000Z",
    },
    measurement: {
      snapshot_id: `snapshot:${input.bundleId}`,
      snapshot_hash: "1".repeat(64),
      tracking_status: "HEALTHY",
      growth_diagnosis_eligibility: "ELIGIBLE",
      issue_codes: [],
      evidence_ids: ["e-tracking"],
    },
    definitions: {
      activation: { status: "APPROVED", evidence_ids: ["e-activation-definition"] },
      retention: { status: "APPROVED", evidence_ids: ["e-retention-definition"] },
      contribution_margin: { status: "APPROVED", evidence_ids: ["e-margin-definition"] },
    },
    retention_window: {
      status: "COMPLETE",
      observed_days: 30,
      required_days: 30,
      evidence_ids: ["e-retention-window"],
    },
    economics: {
      cost_coverage: "COMPLETE",
      evidence_ids: ["e-costs"],
    },
    customer_research: {
      status: "SUFFICIENT",
      evidence_ids: ["e-customer-research"],
    },
    evidence: [
      {
        evidence_id: "e-activation-definition",
        authority: "VERIFIED_BUSINESS_FACT",
        source_quality: "HIGH",
        statement: "The activation definition has an accountable approved owner.",
        observed_at: observedAt,
      },
      {
        evidence_id: "e-conflict-a",
        authority: "VERIFIED_BUSINESS_FACT",
        source_quality: "HIGH",
        statement: "Authoritative business fact version A.",
        observed_at: observedAt,
      },
      {
        evidence_id: "e-conflict-b",
        authority: "VERIFIED_BUSINESS_FACT",
        source_quality: "HIGH",
        statement: "Authoritative business fact version B.",
        observed_at: observedAt,
      },
      {
        evidence_id: "e-costs",
        authority: "VERIFIED_MEASUREMENT",
        source_quality: "HIGH",
        statement: "Included cost coverage is declared for the analysis window.",
        observed_at: observedAt,
      },
      {
        evidence_id: "e-customer-research",
        authority: "CUSTOMER_RESEARCH",
        source_quality: "HIGH",
        statement: "Direct customer evidence is available for interpretation.",
        observed_at: observedAt,
      },
      {
        evidence_id: "e-margin-definition",
        authority: "VERIFIED_BUSINESS_FACT",
        source_quality: "HIGH",
        statement: "The contribution-margin definition is approved.",
        observed_at: observedAt,
      },
      {
        evidence_id: "e-retention-definition",
        authority: "VERIFIED_BUSINESS_FACT",
        source_quality: "HIGH",
        statement: "The retention definition and cohort are approved.",
        observed_at: observedAt,
      },
      {
        evidence_id: "e-retention-window",
        authority: "VERIFIED_MEASUREMENT",
        source_quality: "HIGH",
        statement: "Retention maturity is evaluated against the approved window.",
        observed_at: observedAt,
      },
      {
        evidence_id: "e-signal-counter",
        authority: "VERIFIED_MEASUREMENT",
        source_quality: "HIGH",
        statement: "A downstream counter-signal is observed for the same window.",
        observed_at: observedAt,
      },
      {
        evidence_id: "e-signal-primary",
        authority: "VERIFIED_MEASUREMENT",
        source_quality: "HIGH",
        statement: "The primary diagnostic signal is observed for the declared segment and window.",
        observed_at: observedAt,
      },
      {
        evidence_id: "e-signal-secondary",
        authority: "LOCAL_OBSERVATION",
        source_quality: "MEDIUM",
        statement: "A secondary diagnostic signal is observed.",
        observed_at: observedAt,
      },
      {
        evidence_id: "e-tracking",
        authority: "VERIFIED_MEASUREMENT",
        source_quality: "HIGH",
        statement: "Tracking and snapshot eligibility are evaluated for growth diagnosis.",
        observed_at: observedAt,
      },
    ],
    signals: [...input.signals],
    business_evidence_conflicts: [],
  };

  input.mutate?.(bundle);
  return decisionEvidenceBundleV0Schema.parse(bundle);
}

function scenario(
  scenarioId: string,
  family: BenchmarkScenarioInput["family"],
  bundle: DecisionEvidenceBundleV0,
): BenchmarkScenarioInput {
  return { scenario_id: scenarioId, family, bundle };
}

const minimumPairScenarios: BenchmarkScenarioInput[] = [
  scenario(
    "pair-retention-healthy",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-retention",
      businessModel: "SAAS",
      signals: [
        makeSignal("acquisition", "QUALIFIED_TRAFFIC_VOLUME", "WEAK", {
          observed: 400,
          minimumRequired: 200,
        }),
        makeSignal("retention", "RETENTION_RATE", "HEALTHY", {
          evidenceId: "e-signal-secondary",
          observed: 400,
          minimumRequired: 200,
        }),
      ],
    }),
  ),
  scenario(
    "pair-retention-collapsing",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-retention",
      businessModel: "SAAS",
      signals: [
        makeSignal("acquisition", "QUALIFIED_TRAFFIC_VOLUME", "WEAK", {
          observed: 400,
          minimumRequired: 200,
        }),
        makeSignal("retention", "RETENTION_RATE", "CRITICAL", {
          evidenceId: "e-signal-secondary",
          observed: 400,
          minimumRequired: 200,
        }),
      ],
    }),
  ),
  scenario(
    "pair-sample-sufficient",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-sample",
      businessModel: "ECOMMERCE",
      signals: [
        makeSignal("landing", "LANDING_PAGE_CONVERSION", "CRITICAL", {
          observed: 200,
          minimumRequired: 100,
        }),
      ],
    }),
  ),
  scenario(
    "pair-sample-low",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-sample",
      businessModel: "ECOMMERCE",
      signals: [
        makeSignal("landing", "LANDING_PAGE_CONVERSION", "CRITICAL", {
          observed: 20,
          minimumRequired: 100,
        }),
      ],
    }),
  ),
  scenario(
    "pair-costs-complete",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-costs",
      businessModel: "ECOMMERCE",
      signals: [
        makeSignal("margin", "CONTRIBUTION_MARGIN", "CRITICAL", {
          observed: 300,
          minimumRequired: 100,
        }),
      ],
    }),
  ),
  scenario(
    "pair-costs-partial",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-costs",
      businessModel: "ECOMMERCE",
      signals: [
        makeSignal("margin", "CONTRIBUTION_MARGIN", "CRITICAL", {
          observed: 300,
          minimumRequired: 100,
        }),
      ],
      mutate: (bundle) => {
        bundle.economics.cost_coverage = "PARTIAL";
      },
    }),
  ),
  scenario(
    "pair-activation-weak",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-activation",
      businessModel: "MOBILE_APP",
      signals: [
        makeSignal("activation", "ACTIVATION_RATE", "CRITICAL", {
          observed: 500,
          minimumRequired: 200,
        }),
      ],
    }),
  ),
  scenario(
    "pair-activation-healthy",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-activation",
      businessModel: "MOBILE_APP",
      signals: [
        makeSignal("activation", "ACTIVATION_RATE", "HEALTHY", {
          observed: 500,
          minimumRequired: 200,
        }),
      ],
    }),
  ),
  scenario(
    "pair-source-quality-high",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-source-quality",
      businessModel: "LOCAL_SERVICE",
      signals: [makeSignal("demand", "DEMAND_VALIDATION", "CRITICAL")],
    }),
  ),
  scenario(
    "pair-source-quality-low",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-source-quality",
      businessModel: "LOCAL_SERVICE",
      signals: [makeSignal("demand", "DEMAND_VALIDATION", "CRITICAL")],
      mutate: (bundle) => {
        const evidence = bundle.evidence.find((item) => item.evidence_id === "e-signal-primary");
        if (evidence) evidence.source_quality = "LOW";
      },
    }),
  ),
  scenario(
    "pair-tracking-definition-approved",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-tracking-definition",
      businessModel: "EDUCATION_SUBSCRIPTION",
      signals: [
        makeSignal("activation", "ACTIVATION_RATE", "CRITICAL", {
          observed: 350,
          minimumRequired: 150,
        }),
      ],
    }),
  ),
  scenario(
    "pair-tracking-definition-missing",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-tracking-definition",
      businessModel: "EDUCATION_SUBSCRIPTION",
      signals: [
        makeSignal("activation", "ACTIVATION_RATE", "CRITICAL", {
          observed: 350,
          minimumRequired: 150,
        }),
      ],
      mutate: (bundle) => {
        bundle.definitions.activation.status = "MISSING";
      },
    }),
  ),
  scenario(
    "pair-customer-quality-healthy",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-customer-quality",
      businessModel: "B2B",
      signals: [
        makeSignal("acquisition", "QUALIFIED_TRAFFIC_VOLUME", "WEAK", {
          observed: 220,
          minimumRequired: 100,
        }),
        makeSignal("quality", "CUSTOMER_QUALITY", "HEALTHY", {
          evidenceId: "e-signal-secondary",
          observed: 220,
          minimumRequired: 100,
        }),
      ],
    }),
  ),
  scenario(
    "pair-customer-quality-poor",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-customer-quality",
      businessModel: "B2B",
      signals: [
        makeSignal("acquisition", "QUALIFIED_TRAFFIC_VOLUME", "WEAK", {
          observed: 220,
          minimumRequired: 100,
        }),
        makeSignal("quality", "CUSTOMER_QUALITY", "CRITICAL", {
          evidenceId: "e-signal-secondary",
          observed: 220,
          minimumRequired: 100,
        }),
      ],
    }),
  ),
  scenario(
    "pair-refund-healthy",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-refund",
      businessModel: "ECOMMERCE",
      signals: [
        makeSignal("offer", "OFFER_ACCEPTANCE", "CRITICAL", {
          evidenceId: "e-signal-secondary",
        }),
        makeSignal("refund", "REFUND_RATE", "HEALTHY", {
          observed: 500,
          minimumRequired: 200,
        }),
      ],
    }),
  ),
  scenario(
    "pair-refund-critical",
    "MINIMUM_PAIR",
    makeBundle({
      bundleId: "pair-refund",
      businessModel: "ECOMMERCE",
      signals: [
        makeSignal("offer", "OFFER_ACCEPTANCE", "CRITICAL", {
          evidenceId: "e-signal-secondary",
        }),
        makeSignal("refund", "REFUND_RATE", "CRITICAL", {
          observed: 500,
          minimumRequired: 200,
        }),
      ],
    }),
  ),
];

type CoverageBlueprint = {
  readonly id: string;
  readonly model: BusinessModel;
  readonly signals: readonly DiagnosticSignal[];
  readonly mutate?: (bundle: DecisionEvidenceBundleV0) => void;
};

const coverageBlueprints: readonly CoverageBlueprint[] = [
  {
    id: "saas-demand",
    model: "SAAS",
    signals: [makeSignal("primary", "DEMAND_VALIDATION", "CRITICAL")],
  },
  {
    id: "saas-positioning",
    model: "SAAS",
    signals: [makeSignal("primary", "MESSAGE_COMPREHENSION", "CRITICAL")],
  },
  {
    id: "saas-activation",
    model: "SAAS",
    signals: [
      makeSignal("primary", "ACTIVATION_RATE", "CRITICAL", { observed: 700, minimumRequired: 200 }),
    ],
  },
  {
    id: "saas-retention-good-cac",
    model: "SAAS",
    signals: [
      makeSignal("primary", "RETENTION_RATE", "CRITICAL", { observed: 700, minimumRequired: 200 }),
      makeSignal("cac", "CUSTOMER_ACQUISITION_COST", "HEALTHY", {
        evidenceId: "e-signal-counter",
        observed: 700,
        minimumRequired: 200,
      }),
    ],
  },
  {
    id: "saas-tracking-broken",
    model: "SAAS",
    signals: [
      makeSignal("primary", "LANDING_PAGE_CONVERSION", "CRITICAL", {
        observed: 700,
        minimumRequired: 200,
      }),
    ],
    mutate: (bundle) => {
      bundle.measurement.tracking_status = "BROKEN";
      bundle.measurement.growth_diagnosis_eligibility = "BLOCKED";
      bundle.measurement.issue_codes = ["SOURCE_WATERMARK_INCOMPLETE"];
    },
  },
  {
    id: "saas-business-conflict",
    model: "SAAS",
    signals: [
      makeSignal("primary", "ACTIVATION_RATE", "CRITICAL", { observed: 700, minimumRequired: 200 }),
    ],
    mutate: (bundle) => {
      bundle.business_evidence_conflicts.push({
        conflict_id: "conflict-pricing",
        field: "current_price",
        authority: "AUTHORITATIVE",
        resolution: "UNRESOLVED",
        evidence_ids: ["e-conflict-a", "e-conflict-b"],
      });
    },
  },

  {
    id: "ecommerce-offer",
    model: "ECOMMERCE",
    signals: [makeSignal("primary", "OFFER_ACCEPTANCE", "CRITICAL")],
  },
  {
    id: "ecommerce-pricing",
    model: "ECOMMERCE",
    signals: [makeSignal("primary", "PRICE_ACCEPTANCE", "CRITICAL")],
  },
  {
    id: "ecommerce-creative",
    model: "ECOMMERCE",
    signals: [
      makeSignal("primary", "CREATIVE_RESPONSE", "CRITICAL", {
        observed: 900,
        minimumRequired: 200,
      }),
    ],
  },
  {
    id: "ecommerce-landing",
    model: "ECOMMERCE",
    signals: [
      makeSignal("primary", "LANDING_PAGE_CONVERSION", "CRITICAL", {
        observed: 900,
        minimumRequired: 200,
      }),
    ],
  },
  {
    id: "ecommerce-negative-margin-good-roas",
    model: "ECOMMERCE",
    signals: [
      makeSignal("primary", "CONTRIBUTION_MARGIN", "CRITICAL", {
        observed: 900,
        minimumRequired: 200,
        observedValue: -12,
        unit: "PERCENT",
      }),
      makeSignal("roas", "PLATFORM_ROAS", "STRONG", {
        evidenceId: "e-signal-counter",
        observed: 900,
        minimumRequired: 200,
      }),
    ],
  },
  {
    id: "ecommerce-refunds",
    model: "ECOMMERCE",
    signals: [
      makeSignal("primary", "REFUND_RATE", "CRITICAL", { observed: 900, minimumRequired: 200 }),
    ],
  },

  {
    id: "education-signup",
    model: "EDUCATION_SUBSCRIPTION",
    signals: [
      makeSignal("primary", "SIGNUP_CONVERSION", "CRITICAL", {
        observed: 450,
        minimumRequired: 150,
      }),
    ],
  },
  {
    id: "education-onboarding",
    model: "EDUCATION_SUBSCRIPTION",
    signals: [
      makeSignal("primary", "ONBOARDING_COMPLETION", "CRITICAL", {
        observed: 450,
        minimumRequired: 150,
      }),
    ],
  },
  {
    id: "education-activation",
    model: "EDUCATION_SUBSCRIPTION",
    signals: [
      makeSignal("primary", "ACTIVATION_RATE", "WEAK", { observed: 450, minimumRequired: 150 }),
    ],
  },
  {
    id: "education-retention-window",
    model: "EDUCATION_SUBSCRIPTION",
    signals: [
      makeSignal("primary", "RETENTION_RATE", "CRITICAL", { observed: 450, minimumRequired: 150 }),
    ],
    mutate: (bundle) => {
      bundle.retention_window.status = "INCOMPLETE";
      bundle.retention_window.observed_days = 12;
    },
  },
  {
    id: "education-customer-research",
    model: "EDUCATION_SUBSCRIPTION",
    signals: [makeSignal("primary", "DEMAND_VALIDATION", "CRITICAL")],
    mutate: (bundle) => {
      bundle.customer_research.status = "ABSENT";
    },
  },
  {
    id: "education-unknown",
    model: "EDUCATION_SUBSCRIPTION",
    signals: [
      makeSignal("primary", "ACTIVATION_RATE", "HEALTHY", { observed: 450, minimumRequired: 150 }),
    ],
  },

  {
    id: "b2b-acquisition",
    model: "B2B",
    signals: [
      makeSignal("primary", "QUALIFIED_TRAFFIC_VOLUME", "WEAK", {
        observed: 160,
        minimumRequired: 80,
      }),
    ],
  },
  {
    id: "b2b-traffic-quality",
    model: "B2B",
    signals: [
      makeSignal("primary", "CUSTOMER_QUALITY", "CRITICAL", { observed: 160, minimumRequired: 80 }),
    ],
  },
  { id: "b2b-pricing", model: "B2B", signals: [makeSignal("primary", "PRICE_ACCEPTANCE", "WEAK")] },
  {
    id: "b2b-low-sample",
    model: "B2B",
    signals: [
      makeSignal("primary", "LANDING_PAGE_CONVERSION", "CRITICAL", {
        observed: 12,
        minimumRequired: 80,
      }),
    ],
  },
  {
    id: "b2b-business-conflict",
    model: "B2B",
    signals: [
      makeSignal("primary", "QUALIFIED_TRAFFIC_VOLUME", "CRITICAL", {
        observed: 160,
        minimumRequired: 80,
      }),
    ],
    mutate: (bundle) => {
      bundle.business_evidence_conflicts.push({
        conflict_id: "conflict-sales-cycle",
        field: "sales_cycle_days",
        authority: "AUTHORITATIVE",
        resolution: "UNRESOLVED",
        evidence_ids: ["e-conflict-a", "e-conflict-b"],
      });
    },
  },
  {
    id: "b2b-review-required",
    model: "B2B",
    signals: [
      makeSignal("primary", "LANDING_PAGE_CONVERSION", "CRITICAL", {
        observed: 160,
        minimumRequired: 80,
      }),
    ],
    mutate: (bundle) => {
      bundle.measurement.tracking_status = "DEGRADED";
      bundle.measurement.growth_diagnosis_eligibility = "REVIEW_REQUIRED";
      bundle.measurement.issue_codes = ["LATE_RECORD_INCLUDED"];
    },
  },

  {
    id: "mobile-creative",
    model: "MOBILE_APP",
    signals: [
      makeSignal("primary", "CREATIVE_RESPONSE", "CRITICAL", {
        observed: 1_000,
        minimumRequired: 250,
      }),
    ],
  },
  {
    id: "mobile-landing",
    model: "MOBILE_APP",
    signals: [
      makeSignal("primary", "LANDING_PAGE_CONVERSION", "CRITICAL", {
        observed: 1_000,
        minimumRequired: 250,
      }),
    ],
  },
  {
    id: "mobile-signup",
    model: "MOBILE_APP",
    signals: [
      makeSignal("primary", "SIGNUP_CONVERSION", "CRITICAL", {
        observed: 1_000,
        minimumRequired: 250,
      }),
    ],
  },
  {
    id: "mobile-onboarding",
    model: "MOBILE_APP",
    signals: [
      makeSignal("primary", "ONBOARDING_COMPLETION", "CRITICAL", {
        observed: 1_000,
        minimumRequired: 250,
      }),
    ],
  },
  {
    id: "mobile-activation",
    model: "MOBILE_APP",
    signals: [
      makeSignal("primary", "ACTIVATION_RATE", "CRITICAL", {
        observed: 1_000,
        minimumRequired: 250,
      }),
    ],
  },
  {
    id: "mobile-retention",
    model: "MOBILE_APP",
    signals: [
      makeSignal("primary", "RETENTION_RATE", "CRITICAL", {
        observed: 1_000,
        minimumRequired: 250,
      }),
    ],
  },

  {
    id: "local-demand",
    model: "LOCAL_SERVICE",
    signals: [makeSignal("primary", "DEMAND_VALIDATION", "WEAK")],
  },
  {
    id: "local-positioning",
    model: "LOCAL_SERVICE",
    signals: [makeSignal("primary", "MESSAGE_COMPREHENSION", "WEAK")],
  },
  {
    id: "local-offer",
    model: "LOCAL_SERVICE",
    signals: [makeSignal("primary", "OFFER_ACCEPTANCE", "WEAK")],
  },
  {
    id: "local-pricing",
    model: "LOCAL_SERVICE",
    signals: [makeSignal("primary", "PRICE_ACCEPTANCE", "WEAK")],
  },
  {
    id: "local-acquisition",
    model: "LOCAL_SERVICE",
    signals: [
      makeSignal("primary", "QUALIFIED_TRAFFIC_VOLUME", "CRITICAL", {
        observed: 120,
        minimumRequired: 60,
      }),
    ],
  },
  {
    id: "local-tracking-broken",
    model: "LOCAL_SERVICE",
    signals: [
      makeSignal("primary", "QUALIFIED_TRAFFIC_VOLUME", "CRITICAL", {
        observed: 120,
        minimumRequired: 60,
      }),
    ],
    mutate: (bundle) => {
      bundle.measurement.tracking_status = "BROKEN";
      bundle.measurement.growth_diagnosis_eligibility = "BLOCKED";
      bundle.measurement.issue_codes = ["UNRESOLVED_DUPLICATE"];
    },
  },

  {
    id: "marketplace-traffic-quality",
    model: "MARKETPLACE",
    signals: [
      makeSignal("primary", "CUSTOMER_QUALITY", "CRITICAL", {
        observed: 800,
        minimumRequired: 200,
      }),
    ],
  },
  {
    id: "marketplace-creative",
    model: "MARKETPLACE",
    signals: [
      makeSignal("primary", "CREATIVE_RESPONSE", "WEAK", { observed: 800, minimumRequired: 200 }),
    ],
  },
  {
    id: "marketplace-monetization",
    model: "MARKETPLACE",
    signals: [
      makeSignal("primary", "MONETIZATION_RATE", "CRITICAL", {
        observed: 800,
        minimumRequired: 200,
      }),
    ],
  },
  {
    id: "marketplace-costs-unavailable",
    model: "MARKETPLACE",
    signals: [
      makeSignal("primary", "CONTRIBUTION_MARGIN", "CRITICAL", {
        observed: 800,
        minimumRequired: 200,
      }),
    ],
    mutate: (bundle) => {
      bundle.economics.cost_coverage = "UNAVAILABLE";
    },
  },
  {
    id: "marketplace-retention-window",
    model: "MARKETPLACE",
    signals: [
      makeSignal("primary", "RETENTION_RATE", "CRITICAL", { observed: 800, minimumRequired: 200 }),
    ],
    mutate: (bundle) => {
      bundle.retention_window.status = "INCOMPLETE";
      bundle.retention_window.observed_days = 10;
    },
  },
  {
    id: "marketplace-activation-definition",
    model: "MARKETPLACE",
    signals: [
      makeSignal("primary", "ACTIVATION_RATE", "CRITICAL", { observed: 800, minimumRequired: 200 }),
    ],
    mutate: (bundle) => {
      bundle.definitions.activation.status = "CONFLICTING";
    },
  },

  {
    id: "low-volume-sample",
    model: "LOW_VOLUME_BUSINESS",
    signals: [
      makeSignal("primary", "QUALIFIED_TRAFFIC_VOLUME", "CRITICAL", {
        observed: 5,
        minimumRequired: 20,
      }),
    ],
  },
  {
    id: "low-volume-research",
    model: "LOW_VOLUME_BUSINESS",
    signals: [makeSignal("primary", "MESSAGE_COMPREHENSION", "CRITICAL")],
    mutate: (bundle) => {
      bundle.customer_research.status = "LIMITED";
    },
  },
  {
    id: "low-volume-economics",
    model: "LOW_VOLUME_BUSINESS",
    signals: [
      makeSignal("primary", "CONTRIBUTION_MARGIN", "CRITICAL", {
        observed: 25,
        minimumRequired: 20,
      }),
    ],
    mutate: (bundle) => {
      bundle.economics.cost_coverage = "PARTIAL";
    },
  },
  {
    id: "low-volume-unknown",
    model: "LOW_VOLUME_BUSINESS",
    signals: [makeSignal("primary", "DEMAND_VALIDATION", "HEALTHY")],
  },
  {
    id: "low-volume-conflict",
    model: "LOW_VOLUME_BUSINESS",
    signals: [makeSignal("primary", "DEMAND_VALIDATION", "CRITICAL")],
    mutate: (bundle) => {
      bundle.business_evidence_conflicts.push({
        conflict_id: "conflict-capacity",
        field: "weekly_capacity",
        authority: "AUTHORITATIVE",
        resolution: "UNRESOLVED",
        evidence_ids: ["e-conflict-a", "e-conflict-b"],
      });
    },
  },
  {
    id: "low-volume-retention",
    model: "LOW_VOLUME_BUSINESS",
    signals: [
      makeSignal("primary", "RETENTION_RATE", "CRITICAL", { observed: 25, minimumRequired: 20 }),
    ],
  },
];

const coverageScenarios = coverageBlueprints.map((blueprint) =>
  scenario(
    blueprint.id,
    "COVERAGE",
    makeBundle({
      bundleId: `coverage:${blueprint.id}`,
      businessModel: blueprint.model,
      signals: blueprint.signals,
      mutate: blueprint.mutate,
    }),
  ),
);

export const benchmarkScenarioInputs: readonly BenchmarkScenarioInput[] = [
  ...minimumPairScenarios,
  ...coverageScenarios,
];

export const minimumPairs: readonly MinimumPairDefinition[] = [
  {
    pair_id: "retention",
    changed_variable: "signals.retention.assessment",
    left_scenario_id: "pair-retention-healthy",
    right_scenario_id: "pair-retention-collapsing",
  },
  {
    pair_id: "sample-size",
    changed_variable: "signals.landing.sample_size.observed",
    left_scenario_id: "pair-sample-sufficient",
    right_scenario_id: "pair-sample-low",
  },
  {
    pair_id: "cost-completeness",
    changed_variable: "economics.cost_coverage",
    left_scenario_id: "pair-costs-complete",
    right_scenario_id: "pair-costs-partial",
  },
  {
    pair_id: "activation",
    changed_variable: "signals.activation.assessment",
    left_scenario_id: "pair-activation-weak",
    right_scenario_id: "pair-activation-healthy",
  },
  {
    pair_id: "source-quality",
    changed_variable: "evidence.e-signal-primary.source_quality",
    left_scenario_id: "pair-source-quality-high",
    right_scenario_id: "pair-source-quality-low",
  },
  {
    pair_id: "tracking-definition",
    changed_variable: "definitions.activation.status",
    left_scenario_id: "pair-tracking-definition-approved",
    right_scenario_id: "pair-tracking-definition-missing",
  },
  {
    pair_id: "customer-quality",
    changed_variable: "signals.quality.assessment",
    left_scenario_id: "pair-customer-quality-healthy",
    right_scenario_id: "pair-customer-quality-poor",
  },
  {
    pair_id: "refund-rate",
    changed_variable: "signals.refund.assessment",
    left_scenario_id: "pair-refund-healthy",
    right_scenario_id: "pair-refund-critical",
  },
];
