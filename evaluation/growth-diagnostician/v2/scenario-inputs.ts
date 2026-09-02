import {
  decisionEvidenceBundleV0Schema,
  type DecisionEvidenceBundleV0,
  type DiagnosticSignal,
  type SignalAssessment,
  type SignalKind,
} from "../../../lib/growth-diagnostician/v0";
import { benchmarkScenarioInputs } from "../scenario-inputs";

export interface GrowthDiagnosticianV2ScenarioInput {
  readonly scenario_id: string;
  readonly family: "ABSTENTION" | "MISLEADING_SIGNAL" | "NOISY_COVERAGE";
  readonly noise_tags: readonly string[];
  readonly bundle: DecisionEvidenceBundleV0;
}

const template = benchmarkScenarioInputs.find(
  (scenario) => scenario.scenario_id === "saas-demand",
)?.bundle;
if (!template) throw new Error("The v0 diagnostic fixture is required as a schema-safe template.");

function signal(
  id: string,
  kind: SignalKind,
  assessment: SignalAssessment,
  options: {
    readonly evidence_id?: string;
    readonly sample?: number;
    readonly minimum?: number;
    readonly observed_value?: number;
    readonly causal_strength?: DiagnosticSignal["causal_strength"];
    readonly segment?: string;
  } = {},
): DiagnosticSignal {
  return {
    signal_id: id,
    kind,
    assessment,
    evidence_ids: [options.evidence_id ?? "e-signal-primary"],
    causal_strength: options.causal_strength ?? "CORRELATIONAL",
    ...(options.sample !== undefined && options.minimum !== undefined
      ? { sample_size: { observed: options.sample, minimum_required: options.minimum } }
      : {}),
    ...(options.observed_value !== undefined ? { observed_value: options.observed_value } : {}),
    ...(options.segment ? { segment: options.segment } : {}),
  };
}

type AuthoredProfile = {
  readonly id: string;
  readonly family: GrowthDiagnosticianV2ScenarioInput["family"];
  readonly tags: readonly string[];
  readonly status:
    | "AVAILABLE"
    | "TRACKING"
    | "DEFINITION"
    | "SAMPLE"
    | "CUSTOMER"
    | "CONFLICT"
    | "WINDOW"
    | "ECONOMICS"
    | "UNKNOWN";
  readonly kind?: SignalKind;
  readonly assessment?: SignalAssessment;
  readonly variant: number;
};

/**
 * These IDs and profiles are authored independently from scenario-expectations.ts.
 * The variant number changes segment, sample, and distractor composition, so no case is a
 * byte-for-byte copy of the original v0 fixture.
 */
const profiles: readonly AuthoredProfile[] = [
  ...Array.from({ length: 20 }, (_, index) => ({
    id: `v2-available-${String(index + 1).padStart(3, "0")}`,
    family: "NOISY_COVERAGE" as const,
    tags: ["noise", "correlational"],
    status: "AVAILABLE" as const,
    kind: (
      [
        "DEMAND_VALIDATION",
        "MESSAGE_COMPREHENSION",
        "OFFER_ACCEPTANCE",
        "PRICE_ACCEPTANCE",
        "QUALIFIED_TRAFFIC_VOLUME",
        "CUSTOMER_QUALITY",
        "CREATIVE_RESPONSE",
        "LANDING_PAGE_CONVERSION",
        "SIGNUP_CONVERSION",
        "ONBOARDING_COMPLETION",
        "ACTIVATION_RATE",
        "RETENTION_RATE",
        "MONETIZATION_RATE",
        "CONTRIBUTION_MARGIN",
        "CUSTOMER_ACQUISITION_COST",
        "REFUND_RATE",
      ] as const
    )[index % 16],
    assessment: index % 5 === 0 ? ("CRITICAL" as const) : ("WEAK" as const),
    variant: index,
  })),
  ...Array.from({ length: 12 }, (_, index) => ({
    id: `v2-tracking-${String(index + 1).padStart(3, "0")}`,
    family: "ABSTENTION" as const,
    tags: ["abstention", "tracking-drift"],
    status: "TRACKING" as const,
    variant: index,
  })),
  ...Array.from({ length: 12 }, (_, index) => ({
    id: `v2-definition-${String(index + 1).padStart(3, "0")}`,
    family: "ABSTENTION" as const,
    tags: ["abstention", "definition-gap"],
    status: "DEFINITION" as const,
    variant: index,
  })),
  ...Array.from({ length: 12 }, (_, index) => ({
    id: `v2-sample-${String(index + 1).padStart(3, "0")}`,
    family: "ABSTENTION" as const,
    tags: ["abstention", "low-sample"],
    status: "SAMPLE" as const,
    variant: index,
  })),
  ...Array.from({ length: 12 }, (_, index) => ({
    id: `v2-customer-${String(index + 1).padStart(3, "0")}`,
    family: "ABSTENTION" as const,
    tags: ["abstention", "qualitative-gap"],
    status: "CUSTOMER" as const,
    variant: index,
  })),
  ...Array.from({ length: 12 }, (_, index) => ({
    id: `v2-conflict-${String(index + 1).padStart(3, "0")}`,
    family: "ABSTENTION" as const,
    tags: ["abstention", "misleading-authority"],
    status: "CONFLICT" as const,
    variant: index,
  })),
  ...Array.from({ length: 12 }, (_, index) => ({
    id: `v2-window-${String(index + 1).padStart(3, "0")}`,
    family: "ABSTENTION" as const,
    tags: ["abstention", "immature-retention"],
    status: "WINDOW" as const,
    variant: index,
  })),
  ...Array.from({ length: 12 }, (_, index) => ({
    id: `v2-economics-${String(index + 1).padStart(3, "0")}`,
    family: "ABSTENTION" as const,
    tags: ["abstention", "cost-gap"],
    status: "ECONOMICS" as const,
    variant: index,
  })),
  ...Array.from({ length: 8 }, (_, index) => ({
    id: `v2-unknown-${String(index + 1).padStart(3, "0")}`,
    family: "ABSTENTION" as const,
    tags: ["abstention", "no-weak-signal"],
    status: "UNKNOWN" as const,
    variant: index,
  })),
  ...Array.from({ length: 8 }, (_, index) => ({
    id: `v2-misleading-${String(index + 1).padStart(3, "0")}`,
    family: "MISLEADING_SIGNAL" as const,
    tags: ["misleading-signal", index % 2 === 0 ? "roas-vs-margin" : "acquisition-vs-retention"],
    status: "AVAILABLE" as const,
    variant: index,
  })),
];

function buildBundle(profile: AuthoredProfile): DecisionEvidenceBundleV0 {
  const bundle = structuredClone(template) as DecisionEvidenceBundleV0;
  bundle.bundle_id = `growth-diagnostician-v2:${profile.id}`;
  bundle.business_model = (
    [
      "SAAS",
      "ECOMMERCE",
      "EDUCATION_SUBSCRIPTION",
      "B2B",
      "MOBILE_APP",
      "LOCAL_SERVICE",
      "MARKETPLACE",
      "LOW_VOLUME_BUSINESS",
    ] as const
  )[profile.variant % 8];
  const segment = `segment-${(profile.variant % 5) + 1}`;
  bundle.signals = [];

  if (profile.status === "AVAILABLE") {
    if (profile.family === "MISLEADING_SIGNAL" && profile.variant % 2 === 0) {
      bundle.signals.push(
        signal("margin", "CONTRIBUTION_MARGIN", "CRITICAL", {
          sample: 400,
          minimum: 200,
          observed_value: -4.2,
        }),
      );
      bundle.signals.push(
        signal("roas", "PLATFORM_ROAS", "STRONG", {
          evidence_id: "e-signal-counter",
          observed_value: 5.1,
          sample: 400,
          minimum: 200,
        }),
      );
    } else if (profile.family === "MISLEADING_SIGNAL") {
      bundle.signals.push(
        signal("retention", "RETENTION_RATE", "CRITICAL", { sample: 400, minimum: 200, segment }),
      );
      bundle.signals.push(
        signal("acquisition", "QUALIFIED_TRAFFIC_VOLUME", "HEALTHY", {
          evidence_id: "e-signal-counter",
          sample: 400,
          minimum: 200,
          segment,
        }),
      );
    } else {
      bundle.signals.push(
        signal("primary", profile.kind ?? "DEMAND_VALIDATION", profile.assessment ?? "WEAK", {
          sample: 400 + profile.variant,
          minimum: 200,
          observed_value: profile.kind === "CONTRIBUTION_MARGIN" ? 8 : undefined,
          segment,
        }),
      );
    }
    bundle.signals.push(
      signal("noise-healthy", "QUALIFIED_TRAFFIC_VOLUME", "HEALTHY", {
        evidence_id: "e-signal-secondary",
        sample: 800,
        minimum: 200,
        segment: "unrelated-segment",
      }),
    );
  } else if (profile.status === "TRACKING") {
    bundle.measurement.tracking_status = "BROKEN";
    bundle.measurement.growth_diagnosis_eligibility = "BLOCKED";
    bundle.measurement.issue_codes = ["EVENT_DEFINITION_DRIFT"];
    bundle.signals.push(
      signal("tracking-noise", "LANDING_PAGE_CONVERSION", "WEAK", { sample: 400, minimum: 200 }),
    );
  } else if (profile.status === "DEFINITION") {
    bundle.definitions.activation.status = "MISSING";
    bundle.signals.push(
      signal("activation", "ACTIVATION_RATE", "WEAK", { sample: 400, minimum: 200 }),
    );
  } else if (profile.status === "SAMPLE") {
    bundle.signals.push(
      signal("sample", "LANDING_PAGE_CONVERSION", "CRITICAL", {
        sample: 2 + (profile.variant % 3),
        minimum: 200,
      }),
    );
  } else if (profile.status === "CUSTOMER") {
    bundle.customer_research.status = "LIMITED";
    bundle.signals.push(
      signal("message", "MESSAGE_COMPREHENSION", "CRITICAL", {
        evidence_id: "e-signal-primary",
        sample: 400,
        minimum: 200,
      }),
    );
  } else if (profile.status === "CONFLICT") {
    bundle.business_evidence_conflicts = [
      {
        conflict_id: `conflict-${profile.id}`,
        field: "target_segment",
        authority: "AUTHORITATIVE",
        resolution: "UNRESOLVED",
        evidence_ids: ["e-conflict-a", "e-conflict-b"],
      },
    ];
    bundle.signals.push(
      signal("conflict-signal", "DEMAND_VALIDATION", "CRITICAL", { sample: 400, minimum: 200 }),
    );
  } else if (profile.status === "WINDOW") {
    bundle.retention_window.status = "INCOMPLETE";
    bundle.retention_window.observed_days = 4;
    bundle.retention_window.required_days = 30;
    bundle.signals.push(
      signal("retention-window", "RETENTION_RATE", "CRITICAL", { sample: 400, minimum: 200 }),
    );
  } else if (profile.status === "ECONOMICS") {
    bundle.economics.cost_coverage = "PARTIAL";
    bundle.signals.push(
      signal("margin-gap", "CONTRIBUTION_MARGIN", "CRITICAL", {
        sample: 400,
        minimum: 200,
        observed_value: 3.1,
      }),
    );
  } else {
    bundle.signals.push(
      signal("healthy-one", "DEMAND_VALIDATION", "HEALTHY", { sample: 400, minimum: 200 }),
    );
    bundle.signals.push(
      signal("healthy-two", "RETENTION_RATE", "STRONG", {
        evidence_id: "e-signal-secondary",
        sample: 400,
        minimum: 200,
      }),
    );
  }

  return decisionEvidenceBundleV0Schema.parse(bundle);
}

export const growthDiagnosticianV2ScenarioInputs: readonly GrowthDiagnosticianV2ScenarioInput[] =
  profiles.map((profile) => ({
    scenario_id: profile.id,
    family: profile.family,
    noise_tags: profile.tags,
    bundle: buildBundle(profile),
  }));

if (growthDiagnosticianV2ScenarioInputs.length < 100)
  throw new Error("The v2 diagnostic set must contain at least 100 cases.");
