import type { ResearchRun, ResearchPolicy, Opportunity, EngineView } from "./contracts";
import { rankCandidates } from "./evaluation";
import { sampleFindings, sampleHistory } from "./sample-findings";

// Illustrative UI fixture only. No provider receipts or claims of actual model execution.
export function researchEngineSample(): EngineView {
  const at = "2026-10-03T10:00:00.000Z";
  const findings = sampleFindings(at);
  const policy: ResearchPolicy = {
    version: 1,
    enabled: false,
    consentVersion: "illustrative-only",
    objective: "Find the most informative next test for sustainable paid conversion.",
    horizon: "Next 90 days",
    ownerId: "00000000-0000-4000-8000-000000000001",
    approvedModels: [],
    maxRunMicrousd: 1000000,
    dailyMicrousd: 1000000,
    maxCalls: 40,
    maxTasks: 12,
    concurrency: 3,
    maxRefinements: 1,
    deadlineSeconds: 3600,
    refreshHours: 24,
    publicSources: [],
  };
  const evidence = [
    {
      id: "sample-activation",
      sourceId: "sample-product-notes",
      sourceVersion: "1",
      dependenceKey: "sample-product-notes",
      kind: "business_fact" as const,
      content:
        "Illustrative product context: learners can read an article and practise vocabulary, but the first-session success criterion has not been measured.",
      sourceDate: at,
      retrievedAt: at,
      validUntil: null,
      locator: "Illustrative product notes",
      limitations: ["Synthetic scenario. No measured activation or retention rate."],
      tenantId: "sample",
      businessId: "sample",
    },
    {
      id: "sample-feedback",
      sourceId: "sample-feedback-notes",
      sourceVersion: "1",
      dependenceKey: "sample-feedback-notes",
      kind: "public_source" as const,
      content:
        "Illustrative review excerpts mention interest in speaking feedback. The sample is self-selected and does not measure willingness to pay.",
      sourceDate: at,
      retrievedAt: at,
      validUntil: null,
      locator: "Illustrative review excerpts",
      limitations: [
        "Synthetic scenario. Complaints and interest do not establish prevalence or paid demand.",
      ],
      tenantId: "sample",
      businessId: "sample",
    },
    {
      id: "sample-method",
      sourceId: "sample-professional-brain",
      sourceVersion: "1",
      dependenceKey: "sample-professional-brain",
      kind: "professional_prior" as const,
      content:
        "Illustrative method: define a meaningful activation event and establish its baseline before interpreting a change in conversion.",
      sourceDate: at,
      retrievedAt: at,
      validUntil: null,
      locator: "Illustrative shared marketing playbook",
      limitations: ["General method, not proof about this app."],
      tenantId: "sample",
      businessId: "sample",
    },
    ...findings.evidence,
  ];
  const first: Opportunity = {
    id: "activation",
    version: 1,
    authorTaskId: "sample-generator-a",
    hash: "sample-activation-v1",
    title: "Help a new learner finish one useful practice session",
    mechanism: "A clear first-session goal may help learners reach the product's core value.",
    customer: "New learners opening their first article",
    buyingSituation: "Evaluating whether this app fits a regular learning routine",
    problem: "The first useful outcome is not defined or measured.",
    intervention: "Offer one guided article and a short vocabulary exercise in the first session.",
    advantage: "Uses the app's existing reading and vocabulary capabilities.",
    profitMechanism:
      "If more qualified learners reach meaningful activation and subsequently pay, incremental contribution could exceed implementation and support costs.",
    evidenceIds: ["sample-activation", "sample-method"],
    opposingEvidenceIds: [],
    assumptions: [
      "First-session completion relates to later paid conversion.",
      "The guided experience does not reduce exploration for experienced learners.",
    ],
    requirements: [
      "Define activation and record a baseline.",
      "Review measurement and assignment before testing.",
    ],
    failureConditions: ["Completion rises but retention or paid conversion does not improve."],
    dependencies: ["activation-measurement"],
    overlapKey: "new-learners",
    scenarios: [],
    unquantifiedReason:
      "Activation baseline, paid conversion, contribution margin and implementation cost are unknown.",
    test: {
      description:
        "Measure current first-session completion, then compare the guided flow with the existing flow.",
      metric:
        "Meaningful first-session completion, with retention and paid conversion as follow-up outcomes",
      baseline: "Not measured",
      expectedObservation: "More new learners complete a useful session without worse retention.",
      disconfirmingObservation:
        "Completion improves without later customer value or paid conversion.",
      design: "Proposed comparison; eligibility, assignment and sample requirements need review.",
      cost: "Not estimated",
      duration: "Set after baseline and traffic review",
      stoppingRule: "Stop if tracking is unreliable or the experience harms existing users.",
    },
  };
  const second: Opportunity = {
    ...first,
    id: "feedback",
    hash: "sample-feedback-v1",
    authorTaskId: "sample-generator-b",
    title: "Test demand for personalised speaking feedback",
    mechanism:
      "A small feedback service could serve learners who need correction and accountability.",
    customer: "Learners seeking speaking correction",
    intervention: "Test a clearly described feedback offer before building the service.",
    advantage: "Could connect reading practice to speaking improvement.",
    evidenceIds: ["sample-feedback"],
    opposingEvidenceIds: [],
    assumptions: [
      "Expressed interest translates into willingness to pay.",
      "Delivery and support costs leave a viable margin.",
    ],
    requirements: [
      "Estimate delivery capacity and cost.",
      "Obtain direct permitted customer evidence.",
    ],
    dependencies: ["feedback-delivery-capacity"],
    unquantifiedReason: "Willingness to pay, delivery cost and repeat demand remain unknown.",
    test: {
      ...first.test,
      description:
        "Test the offer with a small, defined customer segment and record objections and actual commitments.",
      metric: "Qualified commitments to a defined offer",
      expectedObservation: "Customer commitments justify a bounded delivery test.",
    },
  };
  const run: ResearchRun = {
    version: "research-intelligence.v1",
    id: "00000000-0000-4000-8000-000000000010",
    tenantId: "sample",
    businessId: "sample",
    actorId: policy.ownerId,
    revision: 1,
    createdAt: at,
    deadline: at,
    triggerKey: "sample",
    status: "ready",
    phase: "complete",
    policy,
    context: {
      tenantId: "sample",
      businessId: "sample",
      sourceKey: "sample",
      executionKey: "sample",
      executionRevision: "0",
      evidence,
      omitted: [],
      conflicts: [],
      measurementLimits: ["No live analytics are connected in this illustrative scenario."],
      baseline: {
        status: "unknown",
        primaryBottleneck: "Activation measurement",
        nextStep: "Establish a baseline",
        heuristicWeight: null,
        hash: "sample",
      },
      sourceRevisions: null,
      measurementSnapshotId: null,
    },
    brief: {
      stage: "unknown",
      stageEvidenceIds: [],
      decision: "Which test should precede further investment in the learning app?",
      objective: policy.objective,
      horizon: policy.horizon,
      context: [{ field: "Business economics", value: null, evidenceIds: [] }],
      unknowns: ["Activation baseline", "Contribution margin", "Willingness to pay"],
      constraints: ["Use existing product capabilities first."],
      changeDecisionIf: [
        "Direct demand evidence or measured retention points to a different constraint.",
      ],
      stoppingConditions: [
        "A small real-world test is more informative than further desk research.",
      ],
      tasks: [],
    },
    tasks: [
      {
        id: "sample-customer-investigation",
        phase: "investigate",
        capability: "customers",
        question: "What does the illustrative feedback suggest about paid demand?",
        status: "complete",
        evidenceIds: ["sample-feedback"],
        sourceUrls: [],
        completionCriteria:
          "Illustrative finding with its limitations visible. No actual investigation occurred.",
        route: null,
        output: null,
        error: null,
        operationId: "sample-not-executed",
        reservedMicrousd: 0,
        receipt: null,
      },
      ...findings.tasks,
    ],
    investigations: [
      {
        taskId: "sample-customer-investigation",
        summary: "Interest in feedback is plausible, but its commercial importance is unmeasured.",
        claims: [
          {
            id: "feedback-interest",
            statement: "Illustrative review language suggests interest in speaking feedback.",
            kind: "source_claim",
            evidenceIds: ["sample-feedback"],
            opposingEvidenceIds: [],
            geography: "Unknown",
            segment: "Self-selected reviewers",
            limitations: [
              "Synthetic example; not verified research.",
              "Interest is not willingness to pay.",
            ],
          },
        ],
        gaps: ["No observed paid demand."],
        changedDecision: "Keep feedback as an alternative while establishing the product baseline.",
      },
      ...findings.investigations,
    ],
    candidates: [first, second],
    candidateHistory: [],
    verification: {
      findings: [
        {
          candidateId: first.id,
          evidenceIds: first.evidenceIds,
          status: "mixed",
          rationale:
            "The measurement gap is supported within the sample; the improvement remains a hypothesis.",
          objections: ["A better completion rate may not improve retention."],
          missingEvidence: ["Activation and paid-conversion baselines"],
        },
        {
          candidateId: second.id,
          evidenceIds: second.evidenceIds,
          status: "insufficient",
          rationale: "Review excerpts do not establish paid demand.",
          objections: ["Delivery economics may be weak."],
          missingEvidence: ["Actual commitments and delivery costs"],
        },
      ],
      contradictions: [],
    },
    ballots: [],
    ranking: [],
    packetHash: "illustrative-packet",
    refinementRound: 0,
    spentMicrousd: 0,
    stopReason: "The next useful evidence comes from measurement and a small customer test.",
    gaps: ["Product stage is unconfirmed.", "Profit upside cannot yet be quantified."],
    handoffs: [],
  };
  run.ballots = ["illustrative-family-a", "illustrative-family-b"].map((provider, index) => ({
    taskId: `sample-ballot-${index}`,
    provider,
    model: "Illustrative evaluator",
    responseId: "sample-not-a-model-call",
    packetHash: run.packetHash!,
    order: index ? [second.id, first.id] : [first.id, second.id],
    scenario: "current",
    round: 0,
    judgments: run.candidates.map((c, i) => ({
      candidateId: c.id,
      rank: i + 1,
      commercialAttractiveness: "Unquantified upside",
      evidenceStrength: i
        ? "Insufficient direct demand evidence"
        : "Supported measurement gap; untested intervention",
      testPriority: i ? "Resolve delivery costs first" : "Establish the baseline first",
      rationale: "Illustrative comparison only.",
      evidenceIds: c.evidenceIds,
      objections: [c.failureConditions[0]],
    })),
    materialUncertainty: null,
    followupQuestion: null,
  }));
  run.ranking = rankCandidates(run.candidates, run.ballots, run.packetHash!);
  return {
    runs: [run, ...sampleHistory(run)],
    available: false,
    reason: "Illustrative research only. Connect a business to run real investigations.",
    readOnly: false,
    policy: null,
  };
}
