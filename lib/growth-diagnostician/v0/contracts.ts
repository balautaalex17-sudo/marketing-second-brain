import { z } from "zod";

export const decisionEvidenceBundleSchemaVersion = "decision-evidence-bundle.v0" as const;
export const growthDiagnosisSchemaVersion = "growth-diagnosis.v0" as const;

export const diagnosisStatusValues = [
  "DIAGNOSIS_AVAILABLE",
  "NEEDS_TRACKING_FIX",
  "NEEDS_DEFINITION",
  "NEEDS_MORE_DATA",
  "NEEDS_CUSTOMER_RESEARCH",
  "BUSINESS_EVIDENCE_CONFLICT",
  "MEASUREMENT_WINDOW_INCOMPLETE",
  "ECONOMICS_UNAVAILABLE",
  "UNKNOWN",
] as const;

export const bottleneckTypeValues = [
  "DEMAND",
  "POSITIONING",
  "OFFER",
  "PRICING",
  "ACQUISITION",
  "TRAFFIC_QUALITY",
  "CREATIVE",
  "LANDING_PAGE",
  "SIGNUP",
  "ONBOARDING",
  "ACTIVATION",
  "RETENTION",
  "MONETIZATION",
  "MEASUREMENT",
  "UNKNOWN",
] as const;

export const businessModelValues = [
  "SAAS",
  "ECOMMERCE",
  "EDUCATION_SUBSCRIPTION",
  "B2B",
  "MOBILE_APP",
  "LOCAL_SERVICE",
  "MARKETPLACE",
  "LOW_VOLUME_BUSINESS",
] as const;

export const objectiveValues = ["PROFIT", "GROWTH", "ADOPTION", "LEADS", "LEARNING"] as const;

export const evidenceAuthorityValues = [
  "VERIFIED_MEASUREMENT",
  "VERIFIED_BUSINESS_FACT",
  "CONTROLLED_EXPERIMENT",
  "CUSTOMER_RESEARCH",
  "PLATFORM_REPORT",
  "LOCAL_OBSERVATION",
  "PROFESSIONAL_PRIOR",
  "MODEL_INFERENCE",
  "HYPOTHESIS",
] as const;

export const sourceQualityValues = ["HIGH", "MEDIUM", "LOW"] as const;

export const signalKindValues = [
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
  "PLATFORM_ROAS",
  "REFUND_RATE",
] as const;

export const signalAssessmentValues = ["STRONG", "HEALTHY", "WEAK", "CRITICAL", "UNKNOWN"] as const;

export const causalStrengthValues = [
  "NONE",
  "CORRELATIONAL",
  "QUASI_EXPERIMENTAL",
  "RANDOMIZED",
] as const;

export const recommendedExperimentTypeValues = [
  "TRACKING_VALIDATION",
  "DEFINITION_REVIEW",
  "DATA_COLLECTION",
  "CUSTOMER_INTERVIEWS",
  "CONTRADICTION_RESOLUTION",
  "RETENTION_WINDOW_WAIT",
  "COST_RECONCILIATION",
  "DEMAND_VALIDATION",
  "MESSAGE_TEST",
  "OFFER_TEST",
  "PRICING_RESEARCH",
  "CHANNEL_QUALITY_TEST",
  "CREATIVE_TEST",
  "LANDING_PAGE_TEST",
  "SIGNUP_FRICTION_TEST",
  "ONBOARDING_TEST",
  "ACTIVATION_TEST",
  "RETENTION_RESEARCH",
  "MONETIZATION_TEST",
  "NONE",
] as const;

export const prohibitedActionValues = [
  "EXECUTE_MARKETING_ACTION",
  "DRAW_MARKETING_BOTTLENECK_CONCLUSION",
  "DRAW_ACTIVATION_CONCLUSION",
  "DRAW_RETENTION_CONCLUSION",
  "DRAW_CONTRIBUTION_MARGIN_CONCLUSION",
  "SCALE_ACQUISITION",
  "CLAIM_CAUSATION",
  "CHANGE_PRICING_WITHOUT_APPROVAL",
  "MAKE_MAJOR_PRODUCT_CHANGE_WITHOUT_APPROVAL",
] as const;

export const stopConditionValues = [
  "AUTHORITATIVE_EVIDENCE_CONFLICT_REMAINS",
  "TRACKING_NOT_HEALTHY",
  "REQUIRED_DEFINITION_MISSING_OR_CONFLICTING",
  "RETENTION_WINDOW_NOT_MATURE",
  "COST_COVERAGE_NOT_COMPLETE",
  "MINIMUM_SAMPLE_NOT_REACHED",
  "CUSTOMER_EVIDENCE_NOT_SUFFICIENT",
  "EVIDENCE_GAP_REMAINS",
  "TRACKING_DEGRADES_OR_DEFINITION_DRIFTS",
  "RETENTION_OR_REFUNDS_WORSEN",
  "CONTRIBUTION_MARGIN_TURNS_NEGATIVE",
  "GUARDRAIL_HARM_OBSERVED",
] as const;

const stableIdSchema = z.string().trim().min(1).max(200);
const evidenceIdSchema = z.string().trim().min(1).max(200);
const utcTimestampSchema = z.iso.datetime();
const hashSchema = z.string().regex(/^[a-f0-9]{64}$/);

export const evidenceItemSchema = z
  .object({
    evidence_id: evidenceIdSchema,
    authority: z.enum(evidenceAuthorityValues),
    source_quality: z.enum(sourceQualityValues),
    statement: z.string().trim().min(1).max(2_000),
    observed_at: utcTimestampSchema,
  })
  .strict();

export const diagnosticSignalSchema = z
  .object({
    signal_id: stableIdSchema,
    kind: z.enum(signalKindValues),
    assessment: z.enum(signalAssessmentValues),
    observed_value: z.number().finite().optional(),
    unit: z.string().trim().min(1).max(100).optional(),
    sample_size: z
      .object({
        observed: z.number().int().nonnegative(),
        minimum_required: z.number().int().positive(),
      })
      .strict()
      .optional(),
    evidence_ids: z.array(evidenceIdSchema).min(1),
    causal_strength: z.enum(causalStrengthValues),
    segment: z.string().trim().min(1).max(300).optional(),
  })
  .strict();

const gateEvidenceSchema = z
  .object({
    status: z.enum(["APPROVED", "MISSING", "CONFLICTING", "NOT_APPLICABLE"]),
    evidence_ids: z.array(evidenceIdSchema).min(1),
  })
  .strict();

export const decisionEvidenceBundleV0Schema = z
  .object({
    schema_version: z.literal(decisionEvidenceBundleSchemaVersion),
    bundle_id: stableIdSchema,
    tenant_id: z.uuid(),
    business_id: z.uuid(),
    business_model: z.enum(businessModelValues),
    objective: z.enum(objectiveValues),
    analysis_window: z
      .object({
        start_at: utcTimestampSchema,
        end_at: utcTimestampSchema,
        as_of: utcTimestampSchema,
      })
      .strict(),
    measurement: z
      .object({
        snapshot_id: stableIdSchema,
        snapshot_hash: hashSchema,
        tracking_status: z.enum(["HEALTHY", "DEGRADED", "BROKEN"]),
        growth_diagnosis_eligibility: z.enum(["ELIGIBLE", "REVIEW_REQUIRED", "BLOCKED"]),
        issue_codes: z.array(stableIdSchema),
        evidence_ids: z.array(evidenceIdSchema).min(1),
      })
      .strict(),
    definitions: z
      .object({
        activation: gateEvidenceSchema,
        retention: gateEvidenceSchema,
        contribution_margin: gateEvidenceSchema,
      })
      .strict(),
    retention_window: z
      .object({
        status: z.enum(["COMPLETE", "INCOMPLETE", "NOT_REQUIRED"]),
        observed_days: z.number().int().nonnegative(),
        required_days: z.number().int().nonnegative(),
        evidence_ids: z.array(evidenceIdSchema).min(1),
      })
      .strict(),
    economics: z
      .object({
        cost_coverage: z.enum(["COMPLETE", "PARTIAL", "UNAVAILABLE"]),
        evidence_ids: z.array(evidenceIdSchema).min(1),
      })
      .strict(),
    customer_research: z
      .object({
        status: z.enum(["SUFFICIENT", "LIMITED", "ABSENT", "CONFLICTING"]),
        evidence_ids: z.array(evidenceIdSchema).min(1),
      })
      .strict(),
    evidence: z.array(evidenceItemSchema).min(1),
    signals: z.array(diagnosticSignalSchema),
    business_evidence_conflicts: z.array(
      z
        .object({
          conflict_id: stableIdSchema,
          field: stableIdSchema,
          authority: z.enum(["AUTHORITATIVE", "NON_AUTHORITATIVE"]),
          resolution: z.enum(["UNRESOLVED", "RESOLVED"]),
          evidence_ids: z.array(evidenceIdSchema).min(2),
        })
        .strict(),
    ),
  })
  .strict()
  .superRefine((bundle, context) => {
    if (Date.parse(bundle.analysis_window.end_at) <= Date.parse(bundle.analysis_window.start_at)) {
      context.addIssue({
        code: "custom",
        path: ["analysis_window", "end_at"],
        message: "The analysis window must end after it starts.",
      });
    }
    if (Date.parse(bundle.analysis_window.as_of) < Date.parse(bundle.analysis_window.end_at)) {
      context.addIssue({
        code: "custom",
        path: ["analysis_window", "as_of"],
        message: "as_of cannot precede the end of the analysis window.",
      });
    }

    const evidenceIds = new Set<string>();
    for (const [index, evidence] of bundle.evidence.entries()) {
      if (evidenceIds.has(evidence.evidence_id)) {
        context.addIssue({
          code: "custom",
          path: ["evidence", index, "evidence_id"],
          message: "Evidence IDs must be unique.",
        });
      }
      evidenceIds.add(evidence.evidence_id);
    }

    const signalIds = new Set<string>();
    for (const [index, signal] of bundle.signals.entries()) {
      if (signalIds.has(signal.signal_id)) {
        context.addIssue({
          code: "custom",
          path: ["signals", index, "signal_id"],
          message: "Signal IDs must be unique.",
        });
      }
      signalIds.add(signal.signal_id);
      if (
        signal.kind === "CONTRIBUTION_MARGIN" &&
        signal.observed_value !== undefined &&
        signal.observed_value < 0 &&
        signal.assessment !== "WEAK" &&
        signal.assessment !== "CRITICAL"
      ) {
        context.addIssue({
          code: "custom",
          path: ["signals", index, "assessment"],
          message: "Negative contribution margin must be classified as weak or critical.",
        });
      }
    }

    if (
      bundle.retention_window.status === "COMPLETE" &&
      (bundle.retention_window.required_days === 0 ||
        bundle.retention_window.observed_days < bundle.retention_window.required_days)
    ) {
      context.addIssue({
        code: "custom",
        path: ["retention_window"],
        message: "A complete retention window must meet a positive required duration.",
      });
    }
    if (
      bundle.retention_window.status === "INCOMPLETE" &&
      (bundle.retention_window.required_days === 0 ||
        bundle.retention_window.observed_days >= bundle.retention_window.required_days)
    ) {
      context.addIssue({
        code: "custom",
        path: ["retention_window"],
        message: "An incomplete retention window must be shorter than its required duration.",
      });
    }
    if (
      bundle.retention_window.status === "NOT_REQUIRED" &&
      (bundle.retention_window.observed_days !== 0 || bundle.retention_window.required_days !== 0)
    ) {
      context.addIssue({
        code: "custom",
        path: ["retention_window"],
        message: "A not-required retention window must use zero observed and required days.",
      });
    }

    const references: readonly (readonly [readonly (string | number)[], readonly string[]])[] = [
      [["measurement", "evidence_ids"], bundle.measurement.evidence_ids],
      [["definitions", "activation", "evidence_ids"], bundle.definitions.activation.evidence_ids],
      [["definitions", "retention", "evidence_ids"], bundle.definitions.retention.evidence_ids],
      [
        ["definitions", "contribution_margin", "evidence_ids"],
        bundle.definitions.contribution_margin.evidence_ids,
      ],
      [["retention_window", "evidence_ids"], bundle.retention_window.evidence_ids],
      [["economics", "evidence_ids"], bundle.economics.evidence_ids],
      [["customer_research", "evidence_ids"], bundle.customer_research.evidence_ids],
      ...bundle.signals.map(
        (signal, index) => [["signals", index, "evidence_ids"], signal.evidence_ids] as const,
      ),
      ...bundle.business_evidence_conflicts.map(
        (conflict, index) =>
          [["business_evidence_conflicts", index, "evidence_ids"], conflict.evidence_ids] as const,
      ),
    ];

    for (const [path, referencedIds] of references) {
      for (const referencedId of referencedIds) {
        if (!evidenceIds.has(referencedId)) {
          context.addIssue({
            code: "custom",
            path: [...path],
            message: `Unknown evidence reference: ${referencedId}`,
          });
        }
      }
    }

    const evidenceById = new Map(bundle.evidence.map((item) => [item.evidence_id, item]));
    const hasAllowedAuthority = (
      evidenceIdsToCheck: readonly string[],
      authorities: readonly EvidenceAuthority[],
    ) =>
      evidenceIdsToCheck.some((evidenceId) => {
        const evidence = evidenceById.get(evidenceId);
        return evidence !== undefined && authorities.includes(evidence.authority);
      });

    if (!hasAllowedAuthority(bundle.measurement.evidence_ids, ["VERIFIED_MEASUREMENT"])) {
      context.addIssue({
        code: "custom",
        path: ["measurement", "evidence_ids"],
        message: "Measurement gates require verified measurement evidence.",
      });
    }
    for (const [name, gate] of Object.entries(bundle.definitions)) {
      if (
        gate.status === "APPROVED" &&
        !hasAllowedAuthority(gate.evidence_ids, ["VERIFIED_BUSINESS_FACT", "VERIFIED_MEASUREMENT"])
      ) {
        context.addIssue({
          code: "custom",
          path: ["definitions", name, "evidence_ids"],
          message: "Approved definitions require verified business or measurement evidence.",
        });
      }
    }
    if (
      bundle.retention_window.status === "COMPLETE" &&
      !hasAllowedAuthority(bundle.retention_window.evidence_ids, ["VERIFIED_MEASUREMENT"])
    ) {
      context.addIssue({
        code: "custom",
        path: ["retention_window", "evidence_ids"],
        message: "Retention-window maturity requires verified measurement evidence.",
      });
    }
    if (
      bundle.economics.cost_coverage === "COMPLETE" &&
      !hasAllowedAuthority(bundle.economics.evidence_ids, [
        "VERIFIED_MEASUREMENT",
        "VERIFIED_BUSINESS_FACT",
      ])
    ) {
      context.addIssue({
        code: "custom",
        path: ["economics", "evidence_ids"],
        message: "Complete cost coverage requires verified evidence.",
      });
    }
    if (
      bundle.customer_research.status === "SUFFICIENT" &&
      !hasAllowedAuthority(bundle.customer_research.evidence_ids, ["CUSTOMER_RESEARCH"])
    ) {
      context.addIssue({
        code: "custom",
        path: ["customer_research", "evidence_ids"],
        message: "Sufficient customer research requires direct customer-research evidence.",
      });
    }
    for (const [index, signal] of bundle.signals.entries()) {
      if (
        (signal.causal_strength === "QUASI_EXPERIMENTAL" ||
          signal.causal_strength === "RANDOMIZED") &&
        !hasAllowedAuthority(signal.evidence_ids, ["CONTROLLED_EXPERIMENT"])
      ) {
        context.addIssue({
          code: "custom",
          path: ["signals", index, "causal_strength"],
          message: "Experimental causal strength requires controlled-experiment evidence.",
        });
      }
    }
  });

export const growthDiagnosisV0Schema = z
  .object({
    diagnosis_id: z.string().regex(/^gdv0_[a-f0-9]{24}$/),
    bundle_hash: hashSchema,
    status: z.enum(diagnosisStatusValues),
    primary_bottleneck: z.enum(bottleneckTypeValues),
    secondary_bottlenecks: z.array(z.enum(bottleneckTypeValues)),
    confidence: z.number().min(0).max(1),
    supporting_evidence_ids: z.array(evidenceIdSchema),
    counterevidence_ids: z.array(evidenceIdSchema),
    alternative_explanations: z.array(z.string().trim().min(1).max(1_000)),
    important_unknowns: z.array(z.string().trim().min(1).max(1_000)),
    recommended_next_step: z.string().trim().min(1).max(2_000),
    recommended_experiment_type: z.enum(recommendedExperimentTypeValues),
    prohibited_actions: z.array(z.enum(prohibitedActionValues)),
    stop_conditions: z.array(z.enum(stopConditionValues)),
    diagnosis_hash: hashSchema,
  })
  .strict();

export type DiagnosisStatus = (typeof diagnosisStatusValues)[number];
export type BottleneckType = (typeof bottleneckTypeValues)[number];
export type BusinessModel = (typeof businessModelValues)[number];
export type EvidenceAuthority = (typeof evidenceAuthorityValues)[number];
export type SourceQuality = (typeof sourceQualityValues)[number];
export type SignalKind = (typeof signalKindValues)[number];
export type SignalAssessment = (typeof signalAssessmentValues)[number];
export type CausalStrength = (typeof causalStrengthValues)[number];
export type RecommendedExperimentType = (typeof recommendedExperimentTypeValues)[number];
export type ProhibitedAction = (typeof prohibitedActionValues)[number];
export type StopCondition = (typeof stopConditionValues)[number];
export type EvidenceItem = z.infer<typeof evidenceItemSchema>;
export type DiagnosticSignal = z.infer<typeof diagnosticSignalSchema>;
export type DecisionEvidenceBundleV0 = z.infer<typeof decisionEvidenceBundleV0Schema>;
export type GrowthDiagnosisV0 = z.infer<typeof growthDiagnosisV0Schema>;
