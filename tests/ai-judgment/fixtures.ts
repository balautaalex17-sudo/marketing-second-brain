// Explicitly synthetic contract fixtures. These responses test plumbing, not model capability.
import type {
  Assessment,
  Candidate,
  DecisionContext,
  ModelRoute,
  Proposal,
  RunPolicy,
} from "@/lib/ai-judgment/contracts";
export const now = "2026-09-13T12:00:00.000Z";
export const actorId = "10000000-0000-4000-8000-000000000004";
export const runId = "10000000-0000-4000-8000-000000000050";
export const route: ModelRoute = {
  provider: "openai",
  model: "fixture-model",
  capabilities: ["reasoning", "structured_output"],
  evaluatedTasks: ["diagnose", "assess"],
  maxInputTokens: 100000,
  maxOutputTokens: 6000,
  inputUsdPerMillion: 1,
  outputUsdPerMillion: 2,
  pricingValidUntil: "2027-01-01T00:00:00.000Z",
  reference: "https://developers.openai.com/api/docs/pricing",
};
export const policy: RunPolicy = {
  version: 1,
  enabled: true,
  consentVersion: "fixture-consent",
  approvedModels: [route.model],
  maxRunMicrousd: 1000000,
  dailyMicrousd: 2000000,
  maxCalls: 6,
  maxResearch: 3,
  deadlineSeconds: 600,
  memoryMaxAgeDays: 30,
};
export function context(): DecisionContext {
  const scope = {
    tenantId: "10000000-0000-4000-8000-000000000001",
    businessId: "10000000-0000-4000-8000-000000000002",
  };
  return {
    ...scope,
    sourceKey: "fixture-evidence-version",
    executionKey: "fixture-execution-version",
    executionRevision: "0",
    sourceRevisions: { product: "1", professional: "1" },
    measurementSnapshotId: null,
    evidence: [
      {
        ...scope,
        id: "source-leads",
        sourceId: "crm-export",
        sourceVersion: "1",
        dependenceKey: "crm-export",
        kind: "business_fact",
        content:
          "Synthetic fixture: leads increased, but fewer became paying customers. Customer fit and conversion delay are unknown.",
        sourceDate: now,
        retrievedAt: now,
        validUntil: null,
        locator: `/app/businesses/${scope.businessId}/brief`,
        limitations: ["Synthetic case; no causal inference"],
      },
    ],
    omitted: [{ id: "customer-fit-records", reason: "Not retrieved by the baseline query" }],
    conflicts: [],
    measurementLimits: ["Cost coverage unknown"],
    baseline: {
      status: "NEEDS_MEASUREMENT",
      primaryBottleneck: "MEASUREMENT",
      nextStep: "Complete measurement",
      heuristicWeight: 0.4,
      hash: "a".repeat(64),
    },
  };
}
function candidate(id: string, change: string): Candidate {
  return {
    id,
    title: change,
    workType: "research_study",
    audience: "New paid leads",
    channel: "Internal CRM review",
    proposedChange: change,
    mechanism: "Separate acquisition fit from delayed conversion",
    objective: "Choose a customer-quality intervention",
    successObservation: "A documented comparison of lead fit and follow-up timing",
    disconfirmingResult: "No differences in fit or follow-up timing",
    dependencies: ["Access to permitted CRM records"],
    effort: "One bounded review session",
    costs: null,
    risks: ["Incomplete records can mislead"],
    nextDecision: "Decide between audience revision and follow-up repair",
    evidenceIds: ["source-leads"],
    materialClaimIds: ["observed-leads"],
    readiness: "ready_for_preparation",
    unresolvedDetails: [],
    experimentIntent: "none",
    operationalDesignEvidenceId: null,
    executionBrief: {
      message: null,
      proofClaimIds: [],
      concept: "Review guide",
      format: "Interview guide",
      destination: null,
      variants: [],
      brandConstraints: ["Do not invent customer preferences"],
      draft:
        "Review lead fit, stated buying situation, and recorded follow-up delays. Retain contradictory examples.",
    },
  };
}
export function proposal(c = context(), selected = "fit"): Proposal {
  const candidates = [
    candidate("fit", "Review lead fit"),
    candidate("delay", "Review sales delay"),
    candidate("repair", "Repair documented follow-up omissions"),
  ];
  const fields = [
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
  ] as Proposal["businessBrief"][number]["field"][];
  return {
    schemaVersion: "marketing-judgment.v1",
    businessBrief: fields.map((field) => ({
      field,
      value: null,
      evidenceIds: [],
      status: "unknown",
    })),
    observedProblemOrOpportunity: "More leads are not yet establishing more valuable customers.",
    strategicThesis: {
      customer: "New paid leads",
      problem: "Unknown purchase fit",
      promise: "A useful match to the buying situation",
      deliveryReason: "Unknown; inspect actual offer",
      distribution: "Review current acquisition quality before adding channels",
      notNow: ["Scale spend without contribution margin"],
    },
    claims: [
      {
        id: "observed-leads",
        statement: "Leads increased while fewer became paying customers.",
        kind: "business_fact",
        evidenceIds: ["source-leads"],
        limitations: ["Synthetic fixture"],
        contradictingEvidenceIds: [],
      },
    ],
    mechanisms: [
      {
        id: "fit",
        explanation: "Audience fit may have weakened",
        supportingEvidenceIds: ["source-leads"],
        opposingEvidenceIds: [],
        assumptions: ["Lead mix may have changed"],
        discriminatingObservation: "Compare recent leads' actual purchase situations",
      },
      {
        id: "delay",
        explanation: "Conversions may take longer to mature",
        supportingEvidenceIds: ["source-leads"],
        opposingEvidenceIds: [],
        assumptions: ["Recent cohorts may be immature"],
        discriminatingObservation: "Compare mature cohorts at the same age",
      },
    ],
    preferredMechanismIds: [],
    uncertainty: {
      evidenceStrength: "Limited",
      measurementLimits: "No linked cost or mature cohort records",
      causalIdentification: "No causal effect identified",
      recommendationUncertainty: "Competing explanations remain plausible",
    },
    candidates,
    selection: {
      candidateId: selected,
      orderedCandidateIds: [
        selected,
        ...candidates.map((c) => c.id).filter((id) => id !== selected),
      ],
      whyThis:
        selected === "repair"
          ? "The scoped observation supports preparing a known repair"
          : "Inspect the buying situation before changing acquisition",
      whyNow: "Preparation is reversible and useful despite missing margin",
      strongestAlternativeId: selected === "fit" ? "delay" : "fit",
      whyNotAlternative:
        "The alternative remains plausible and will be revisited using recorded cohort timing",
      winningAssumptions: ["Permitted records contain usable context"],
      wouldChangeDecision: ["Mature cohorts show unchanged fit but delayed follow-up"],
      usefulOutcome: "Choose an intervention with specific customer context",
      interactions: ["Avoid simultaneous acquisition and offer changes"],
    },
    researchRequests: [],
    outcomeInterpretations: [],
    memoryConsideration: c.evidence
      .filter((e) => e.kind === "reviewed_observation")
      .map((e) => ({
        evidenceId: e.id,
        effect: "changes_decision",
        explanation:
          "This local observation concerns the same audience and follow-up mechanism; prepare the documented repair before further customer research",
      })),
    baselineComparison: {
      agrees: false,
      explanation:
        "The baseline's missing measurement does not prevent preparation of a focused review",
      howToTestDisagreement: "Assess whether permitted CRM observations resolve the decision",
    },
    nextTask: "finish",
    stoppingReason:
      "A bounded reversible review is useful; missing profitability data does not block preparation",
  };
}
export function assessment(p: Proposal): Assessment {
  return {
    claims: p.claims.map((claim) => ({
      claimId: claim.id,
      status: "supported",
      explanation:
        "The fixture explicitly describes the observed lead change; it does not establish a cause",
      quotes: [
        { evidenceId: "source-leads", quote: "leads increased, but fewer became paying customers" },
      ],
    })),
    uncataloguedMaterialAssertions: [],
    objections: [],
    strongestAlternative: "Sales-cycle delay remains plausible",
    limitations: "Synthetic contract response, not an independent empirical review",
  };
}
