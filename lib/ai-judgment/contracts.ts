import { z } from "zod";

export const JUDGMENT_VERSION = "marketing-judgment.v1" as const;
export const PROMPT_VERSION = "marketing-strategist.2026-09-14.1" as const;
export const POLICY_VERSION = "judgment-authority.1" as const;
const text = z.string().trim().min(1).max(3000);
const id = z.string().trim().min(1).max(200);
const refs = z.array(id).max(30);
export const claimSchema = z.strictObject({
  id,
  statement: text,
  kind: z.enum([
    "observation",
    "business_fact",
    "external_fact",
    "assumption",
    "hypothesis",
    "recommendation",
  ]),
  evidenceIds: refs,
  limitations: z.array(text).max(10),
  contradictingEvidenceIds: refs,
});
export const researchSchema = z.strictObject({
  id,
  missingFact: text,
  question: text,
  mechanismIds: refs,
  method: z.enum([
    "private_records",
    "public_primary_source",
    "customer_research",
    "binary_analysis",
    "binary_sample_plan",
  ]),
  sourceRecordId: id.nullable(),
  sourceOrMethod: text,
  ifAnswerA: text,
  ifAnswerB: text,
  whyWorthInvestigating: text,
});
export const candidateSchema = z.strictObject({
  id,
  title: z.string().trim().min(1).max(200),
  workType: z.enum([
    "research_study",
    "operational_verification",
    "creative_production",
    "measurement_reconciliation",
    "experiment",
    "maintain",
    "wait",
  ]),
  audience: text.nullable(),
  channel: text.nullable(),
  proposedChange: text,
  mechanism: text,
  objective: text,
  successObservation: text,
  disconfirmingResult: text,
  dependencies: z.array(text).max(12),
  effort: text,
  costs: text.nullable(),
  risks: z.array(text).min(1).max(12),
  nextDecision: text,
  evidenceIds: refs,
  materialClaimIds: refs,
  readiness: z.enum(["sketch", "ready_for_preparation"]),
  unresolvedDetails: z.array(text).max(15),
  experimentIntent: z.enum(["none", "controlled_comparison", "estimate_causal_effect"]),
  operationalDesignEvidenceId: id.nullable(),
  executionBrief: z.strictObject({
    message: text.nullable(),
    proofClaimIds: refs,
    concept: text.nullable(),
    format: text.nullable(),
    destination: text.nullable(),
    variants: z.array(text).max(5),
    brandConstraints: z.array(text).max(10),
    draft: text.nullable(),
  }),
});
export const proposalSchema = z.strictObject({
  schemaVersion: z.literal(JUDGMENT_VERSION),
  businessBrief: z
    .array(
      z.strictObject({
        field: z.enum([
          "objective",
          "horizon",
          "segments",
          "purchase_situation",
          "alternatives",
          "positioning",
          "offer",
          "pricing",
          "distribution",
          "journey",
          "economics",
          "capacity",
          "evidence",
          "constraints",
        ]),
        value: text.nullable(),
        evidenceIds: refs,
        status: z.enum(["supported", "assumed", "unknown"]),
      }),
    )
    .length(14),
  observedProblemOrOpportunity: text,
  strategicThesis: z.strictObject({
    customer: text,
    problem: text,
    promise: text,
    deliveryReason: text,
    distribution: text,
    notNow: z.array(text).max(8),
  }),
  claims: z.array(claimSchema).max(40),
  mechanisms: z
    .array(
      z.strictObject({
        id,
        explanation: text,
        supportingEvidenceIds: refs,
        opposingEvidenceIds: refs,
        assumptions: z.array(text).max(10),
        discriminatingObservation: text,
      }),
    )
    .min(1)
    .max(8),
  preferredMechanismIds: refs,
  uncertainty: z.strictObject({
    evidenceStrength: text,
    measurementLimits: text,
    causalIdentification: text,
    recommendationUncertainty: text,
  }),
  candidates: z.array(candidateSchema).min(1).max(5),
  selection: z.strictObject({
    candidateId: id,
    orderedCandidateIds: refs,
    whyThis: text,
    whyNow: text,
    strongestAlternativeId: id.nullable(),
    whyNotAlternative: text,
    winningAssumptions: z.array(text).max(10),
    wouldChangeDecision: z.array(text).min(1).max(10),
    usefulOutcome: text,
    interactions: z.array(text).max(10),
  }),
  researchRequests: z.array(researchSchema).max(3),
  memoryConsideration: z
    .array(
      z.strictObject({
        evidenceId: id,
        effect: z.enum(["changes_decision", "reinforces", "not_applicable", "contradicts"]),
        explanation: text,
      }),
    )
    .max(20),
  outcomeInterpretations: z
    .array(
      z.strictObject({
        resultEvidenceId: id,
        delivery: text,
        observedPerformance: text,
        causalEffectEvidenceId: id.nullable(),
        uncertainty: text,
        confounders: z.array(text).max(10),
        conditions: text,
        applicabilityLimits: text,
        proposedLesson: text,
        nextDecision: text,
      }),
    )
    .max(5),
  baselineComparison: z.strictObject({
    agrees: z.boolean(),
    explanation: text,
    howToTestDisagreement: text,
  }),
  nextTask: z.enum(["investigate", "challenge", "finish"]),
  stoppingReason: text,
});

export const assessmentSchema = z.strictObject({
  claims: z
    .array(
      z.strictObject({
        claimId: id,
        status: z.enum(["supported", "uncertain", "unsupported"]),
        explanation: text,
        quotes: z.array(z.strictObject({ evidenceId: id, quote: text })).max(8),
      }),
    )
    .max(40),
  uncataloguedMaterialAssertions: z.array(text).max(15),
  objections: z
    .array(z.strictObject({ id, objection: text, evidenceIds: refs, material: z.boolean() }))
    .max(10),
  strongestAlternative: text,
  limitations: text,
});

export type Proposal = z.infer<typeof proposalSchema>;
export type Candidate = z.infer<typeof candidateSchema>;
export type Assessment = z.infer<typeof assessmentSchema>;
export type ResearchRequest = z.infer<typeof researchSchema>;
export interface Evidence {
  id: string;
  sourceId: string;
  sourceVersion: string;
  dependenceKey: string;
  kind:
    | "business_fact"
    | "hypothesis"
    | "directive"
    | "measurement"
    | "professional_prior"
    | "reviewed_observation"
    | "result_observation"
    | "public_source";
  content: string;
  sourceDate: string | null;
  retrievedAt: string;
  validUntil: string | null;
  locator: string;
  limitations: string[];
  tenantId: string;
  businessId: string;
}
export interface DecisionContext {
  tenantId: string;
  businessId: string;
  sourceKey: string;
  executionKey: string;
  executionRevision: string;
  evidence: Evidence[];
  omitted: { id: string; reason: string }[];
  conflicts: unknown[];
  measurementLimits: unknown[];
  baseline: {
    status: string;
    primaryBottleneck: string;
    nextStep: string;
    heuristicWeight: number | null;
    hash: string;
  };
  sourceRevisions: { product: string; professional: string } | null;
  measurementSnapshotId: string | null;
}
export const modelRouteSchema = z.strictObject({
  provider: z.enum(["openai", "anthropic"]),
  model: id,
  capabilities: z
    .array(z.enum(["reasoning", "structured_output", "long_context", "vision"]))
    .min(2),
  evaluatedTasks: z.array(z.enum(["diagnose", "assess"])).min(1),
  maxInputTokens: z.number().int().min(4096).max(200000),
  maxOutputTokens: z.number().int().min(1000).max(20000),
  inputUsdPerMillion: z.number().nonnegative().max(1000),
  outputUsdPerMillion: z.number().nonnegative().max(2000),
  pricingValidUntil: z.iso.datetime(),
  reference: z.url(),
});
export type ModelRoute = z.infer<typeof modelRouteSchema>;
export const runPolicySchema = z.strictObject({
  version: z.number().int().positive(),
  enabled: z.boolean(),
  consentVersion: id,
  approvedModels: z.array(id).min(1).max(10),
  maxRunMicrousd: z.number().int().positive().max(100_000_000),
  dailyMicrousd: z.number().int().positive().max(1_000_000_000),
  maxCalls: z.number().int().min(2).max(8),
  maxResearch: z.number().int().min(0).max(3),
  deadlineSeconds: z.number().int().min(30).max(900),
  memoryMaxAgeDays: z.number().int().min(1).max(90),
});
export type RunPolicy = z.infer<typeof runPolicySchema>;
export type Phase = "diagnose" | "research" | "challenge" | "revise" | "assess" | "complete";
export type RunStatus =
  | "active"
  | "ready_for_review"
  | "needs_revision"
  | "budget_reached"
  | "cancelled"
  | "unavailable"
  | "failed"
  | "external_outcome_unknown"
  | "stale_context";
export interface CallReceipt {
  route: ModelRoute;
  operationId: string;
  task: Phase;
  model: string;
  providerResponseId: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  reservedMicrousd: number;
  chargedMicrousd: number;
  durationMs: number;
  status: "completed" | "failed" | "unknown";
  promptVersion: string;
}
export interface ResearchResult {
  request: ResearchRequest;
  status: "retrieved" | "unavailable" | "duplicate";
  evidenceIds: string[];
  limitation: string;
  retrievedAt: string;
}
export interface JudgmentRun {
  agentProvider?: "chatgpt" | "claude";
  version: typeof JUDGMENT_VERSION;
  id: string;
  operationId: string;
  actorId: string;
  tenantId: string;
  businessId: string;
  revision: number;
  question: string;
  context: DecisionContext;
  policy: RunPolicy;
  promptVersion: typeof PROMPT_VERSION | "marketing-strategist.2026-09-13.1";
  policyVersion: typeof POLICY_VERSION;
  mode: "workflow" | "single_model";
  ablations: { memory: boolean; research: boolean; challenge: boolean };
  status: RunStatus;
  phase: Phase;
  createdAt: string;
  deadline: string;
  supersedesRunId: string | null;
  proposal: Proposal | null;
  proposalHistory: Proposal[];
  assessment: Assessment | null;
  challenge: Assessment | null;
  research: ResearchResult[];
  calls: CallReceipt[];
  spentMicrousd: number;
  revisionRounds: number;
  repairAttempts: number;
  stopReason: string;
  nextStep: {
    owner: "operator" | "administrator" | "system";
    action: string;
    resolvesWhen: string;
  };
  preparedRecordId: string | null;
  cacheKey: string;
  ledgerExperimentId: string | null;
}

export class JudgmentError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
    this.name = "JudgmentError";
  }
}
