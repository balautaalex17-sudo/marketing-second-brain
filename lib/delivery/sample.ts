// Imported only by the labelled preview and disposable tests. Never by connected routes.
import { researchSample } from "@/lib/research/sample";
import { blankPlan } from "@/lib/execution/demo";
import { applyCommand, planReviews } from "@/lib/execution/workflow";
import {
  type Command,
  type ExecutionRecord,
  type Plan,
  type WorkType,
} from "@/lib/execution/contracts";
import { blankMarketing, emptyDelivery, readinessKeys } from "./contracts";
import { applyDeliveryCommand } from "./model";

export function deliverySample() {
  const view = researchSample();
  view.state.delivery = emptyDelivery();
  const actor = { ...view.actor, mode: "demo" as const };
  const cycle = view.state.cycles[0];
  const at = "2026-09-28T10:00:00.000Z";
  let event = 0;
  const command = (r: ExecutionRecord, c: Command) =>
    applyCommand(r, c, actor, r.id, `fixture-${++event}`, at);
  function create(n: number, type: WorkType, title: string, extra: Partial<Plan> = {}) {
    const id = `d0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const plan: Plan = {
      ...blankPlan("demo"),
      title,
      objective: "Help exam learners reach useful practice",
      channel: "Email",
      owner: "Sample operator",
      audience: "New learners in the sample workspace",
      evidenceState: "current",
      measurementHealth: "fit_for_completion_check",
      prerequisitesResolved: true,
      prerequisites: "Fixture checks recorded",
      evidence: [
        {
          id: view.references[0].id,
          title: view.references[0].title,
          detail: "Illustrative source, not a business measurement",
          source: view.references[0].href,
          recordedAt: at,
        },
      ],
      marketing: {
        ...blankMarketing(),
        cycleId: cycle.id,
        deliverables: "One reviewed deliverable and its measurement check",
        acceptance: "Clear message, reviewed destination, and a verified tracking event",
        nextAction: "Review the brief and prepare the deliverable",
        readiness: [...readinessKeys],
        metricDefinition: "Completed first practices divided by eligible new learners",
        eligibility: "New sample accounts",
        exclusions: "Existing customers and internal accounts",
        evaluation: "Review at the end of the recorded observation window",
      },
      ...extra,
    };
    return applyCommand(
      null,
      { type: "create", workType: type, plan },
      actor,
      id,
      `fixture-${++event}`,
      at,
    );
  }
  function approve(r: ExecutionRecord) {
    for (const reviewType of [...planReviews(r), "execution" as const]) {
      r = command(r, { type: "request_review", reviewType });
      r = command(r, {
        type: "review",
        reviewType,
        decision: "approved",
        notes: "Illustrative fixture review",
        conditions: "",
      });
    }
    return r;
  }
  function running(r: ExecutionRecord) {
    r = approve(r);
    r = command(r, { type: "start" });
    return command(r, {
      type: "provider_update",
      outcome: "confirmed",
      note: "Isolated test integration receipt; no provider request",
    });
  }
  const copy = (id: string, name: string, message: string) => ({
    id,
    name,
    hook: message,
    angle: "First useful practice",
    claim: "",
    offer: "Try a practice exercise",
    format: "copy" as const,
    cta: "Start practice",
    audience: "New exam learners",
    channel: "Email",
    concept: "Clear first action",
    copy: message,
    assetUrl: "",
    destinationVersion: "Not published",
    rights: "reviewed" as const,
  });
  let asset = create(1, "creative_production", "Welcome email · first practice", {
    assets: [
      copy(
        "welcome-copy",
        "Welcome email",
        "Your next step is one useful practice.\nChoose an exercise, try it, and see what to work on next.",
      ),
    ],
    marketing: {
      ...blankMarketing(),
      cycleId: cycle.id,
      workStatus: "Completed",
      deliverables: "Email subject, body, and CTA",
      acceptance: "Message and destination reviewed",
    },
  });
  asset = command(asset, { type: "request_review", reviewType: "creative" });
  asset = command(asset, {
    type: "review",
    reviewType: "creative",
    decision: "approved",
    notes: "Sample copy reviewed for clarity and rights",
    conditions: "",
  });
  const campaign = running(
    create(2, "campaign", "First-practice welcome sequence", {
      marketing: {
        ...blankMarketing(),
        cycleId: cycle.id,
        bindings: [{ recordId: asset.id, version: 1, assetId: "welcome-copy" }],
        readiness: [...readinessKeys],
        nextAction: "Check delivery and tracking before the next batch",
        attribution: "Deduplicated first-practice events",
        platformConfiguration: "Email: one welcome message; exclude existing customers",
      },
    }),
  );
  let experiment = create(3, "experiment", "A clearer first practice", {
    methodology: "exploratory",
    channel: "Landing page",
    hypothesis: "A clearer next step may help new learners start practice.",
    baseline: "Current first-session flow",
    assignment: "Before / after cohorts; no random assignment",
    measurementWindow: "Sample observation window: September 14–27",
    primaryMetric: "First-practice completion",
    marketing: {
      ...blankMarketing(),
      cycleId: cycle.id,
      design: "Before / after",
      question: "Do more new learners complete a practice after changing the guidance?",
      change: "Replace the initial instructions",
      evaluation: "Descriptive cohort comparison; no causal attribution",
      metricDefinition: "Completed practices divided by eligible accounts",
      readiness: [...readinessKeys],
      variants: [
        {
          id: "baseline",
          name: "Earlier cohort",
          change: "Existing guidance",
          allocation: 50,
          bindings: [],
        },
        {
          id: "revised",
          name: "Later cohort",
          change: "Simpler guidance",
          allocation: 50,
          bindings: [],
        },
      ],
    },
  });
  experiment = running(experiment);
  experiment = command(experiment, { type: "finish" });
  experiment = command(experiment, {
    type: "result",
    result: {
      deliveredVersion: 1,
      actualAt: at,
      actualChannel: "Landing page",
      actualAccount: "Isolated fixture",
      deviations: "Cohorts differ in time; no randomisation",
      failures: "",
      interruptions: "",
      primaryOutcome: "Completion was higher in the later sample cohort",
      secondaryOutcomes: "Not measured",
      baseline: "Earlier cohort",
      period: "September 14–27, 2026 · illustrative",
      sample: "300 earlier accounts and 320 later accounts",
      delayedOutcomes: "Retention not measured",
      attributionLimitations:
        "Before / after comparison; seasonal and acquisition changes are possible",
      dataQuality: "limited",
      evidence: "Synthetic fixture observations",
      actualSpendMinor: 0,
      productionCostMinor: null,
      conclusion: "inconclusive",
      interpretation: "The descriptive difference does not establish cause",
      nextAction: "replicate",
    },
  });
  const waiting = create(4, "experiment", "Subject line clarity test", {
    methodology: "controlled",
    hypothesis: "A specific subject line may increase qualified visits",
    primaryMetric: "Qualified landing-page visits",
    marketing: {
      ...blankMarketing(),
      cycleId: cycle.id,
      design: "Randomised",
      question: "Does the subject line change qualified visits?",
      change: "Subject line only",
      variants: [
        { id: "control", name: "Control", change: "Current subject", allocation: 50, bindings: [] },
        {
          id: "variant",
          name: "Specific subject",
          change: "Describe the practice",
          allocation: 50,
          bindings: [],
        },
      ],
    },
  });
  const seo = create(5, "landing_page_change", "Exam preparation page brief", {
    channel: "SEO",
    marketing: {
      ...blankMarketing(),
      cycleId: cycle.id,
      workStatus: "In progress",
      deliverables: "Search-intent brief, page outline, internal links",
      nextAction: "Confirm the target query and acceptance criteria",
    },
  });
  const social = create(6, "creative_production", "Practice reminder · social copy", {
    channel: "Organic social",
    assets: [
      copy(
        "social-copy",
        "Social caption",
        "Ten minutes for your next practice.\nPick one skill to work on today.",
      ),
    ],
    marketing: {
      ...blankMarketing(),
      cycleId: cycle.id,
      workStatus: "Needs review",
      nextAction: "Request editorial review",
    },
  });
  const google = create(7, "campaign", "Search acquisition · preparation", {
    channel: "Google",
    account: "Not connected",
    marketing: {
      ...blankMarketing(),
      cycleId: cycle.id,
      workStatus: "Blocked",
      nextAction: "Connect an account and authorise a budget",
      platformConfiguration: "Search campaign draft; keywords and exclusions need review",
    },
  });
  const tracking = create(8, "measurement_reconciliation", "Validate activation tracking", {
    channel: "Measurement",
    decisionId: `strategy:${cycle.id}:p1`,
    marketing: {
      ...blankMarketing(),
      cycleId: cycle.id,
      initiativeId: "p1",
      workStatus: "In progress",
      nextAction: "Compare first-practice events with the source export",
    },
  });
  cycle.priorities[0].commitment!.executionId = tracking.id;
  view.execution = [tracking, seo, campaign, experiment, waiting, asset, social, google];
  view.state.delivery.measurements.push({
    id: "sample-measurement",
    recordId: experiment.id,
    resultId: experiment.results[0].id,
    at,
    actor: actor.id,
    corrects: "",
    value: {
      metric: "First-practice completion",
      definition: "Accounts completing one practice / eligible accounts",
      unit: "percent",
      baseline: 30,
      observed: 39,
      denominator: "Eligible new accounts",
      population: "Illustrative exam learners",
      window: "September 14–27, 2026",
      source: "Synthetic sample fixture",
      extractedAt: at,
      baselineSample: 300,
      observedSample: 320,
      attribution: "Deduplicated business outcomes",
      spendMinor: 0,
      currency: "EUR",
      outcomeCount: null,
      costDefinition: "Not a paid acquisition study",
      guardrails: "No quality or retention claim; not measured",
      limitations: "Non-randomised cohorts. Sample values for interface testing only.",
      secondary: "Not measured",
      uncertainty: "No uncertainty estimator applied",
    },
  });
  view.state.delivery.incidents.push({
    id: "sample-incident",
    recordId: campaign.id,
    title: "Confirm tracking coverage",
    owner: "Sample operator",
    openedAt: at,
    state: "Open",
    acknowledgedAt: "",
    resolvedAt: "",
    resolution: "",
  });
  view.state.delivery.healthChecks.push({
    id: "sample-check",
    recordId: campaign.id,
    at,
    checkedBy: actor.id,
    checkedAt: at,
    expiresAt: "2026-09-28T11:00:00.000Z",
    status: "Passed",
    evidence: "Illustrative check that has expired",
  });
  view.state = applyDeliveryCommand(
    view.state,
    cycle.id,
    {
      type: "insight",
      id: "",
      input: {
        claim: "Clear first-step guidance is worth a controlled follow-up",
        scope: "New exam learners; first session; one sample landing flow",
        topic: "Activation",
        supportingIds: [experiment.results[0].id],
        opposingIds: [],
        limitations: "Observed cohort difference is not a causal finding",
        assessment: "Unassessed",
        lifecycle: "Draft",
        rationale: "The sample outcome raises a question for a controlled study",
        relatedIds: [],
        supersedes: "",
      },
    },
    actor,
    view.execution,
    view.references,
    at,
    "sample-learning",
  );
  view.state = applyDeliveryCommand(
    view.state,
    cycle.id,
    {
      type: "propose",
      input: {
        title: "Investigate first-step guidance",
        kind: "Research question",
        sourceIds: ["sample-learning"],
        targetId: "",
        proposed: "What makes the first practice instruction clear to a new learner?",
        reason: "The observed difference merits investigation before a larger change",
        uncertainty: "Time and acquisition mix may explain the comparison",
        owner: "Sample operator",
      },
    },
    actor,
    view.execution,
    view.references,
    at,
    "sample-proposal",
  );
  return view;
}
