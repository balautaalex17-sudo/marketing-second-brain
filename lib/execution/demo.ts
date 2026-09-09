import { demoStudyCandidates } from "@/lib/operator/demo-studies";
import { type Actor, type ExecutionRecord, type Plan } from "./contracts";
import { applyCommand } from "./workflow";

export const demoActor: Actor = {
  id: "Local operator",
  role: "owner",
  tenantId: "demo",
  businessId: "fieldwork",
  mode: "demo",
};
export const pricingId = "00000000-0000-4000-8000-000000000001";
export const interviewId = "00000000-0000-4000-8000-000000000002";
export const campaignId = "00000000-0000-4000-8000-000000000003";
export const experimentId = "00000000-0000-4000-8000-000000000004";
export function blankPlan(mode: Actor["mode"]): Plan {
  return {
    title: "New work item",
    objective: "Describe the decision this work will inform",
    hypothesis: "",
    rationale: "",
    evidence: [],
    counterevidence: "Not yet assessed",
    unknowns: "Completion scope and source evidence",
    informationValue: "Not assessed",
    primaryMetric: "Document the completion criteria",
    secondaryMetrics: "",
    guardrails: "No external publication or spending",
    prerequisites: "Review the scope and evidence",
    prerequisitesResolved: false,
    stopConditions: "Stop on evidence conflict or missing consent",
    evidenceState: "unknown",
    measurementHealth: "unknown",
    channel: "Manual",
    audience: "",
    destination: "",
    account: "",
    positioning: "",
    offer: "",
    tracking: "",
    owner: mode === "demo" ? "Local operator" : "Unassigned",
    dueDate: "",
    scheduleStart: "",
    scheduleEnd: "",
    timezone: "Europe/Bucharest",
    campaignId: null,
    decisionId: "",
    sourceLearningId: "",
    methodology: "operational_check",
    baseline: "",
    assignment: "",
    sampleRequirements: "",
    measurementWindow: "",
    contaminationRisks: "",
    delayedOutcomes: "Not assessed",
    scope: {
      dataset: mode === "demo" ? "Fieldwork execution scenario" : "Operator-entered work plan",
      period: "Defined per record",
      currency: "EUR",
      units: "Completed checks",
      status: mode === "demo" ? "synthetic" : "operator_reported",
      attribution: "None; completion is not causal uplift",
      limitations: "Revenue, profit and retention are unknown",
    },
    budget: {
      lifetimeMinor: 0,
      dailyMinor: 0,
      allocatedMinor: 0,
      authorityCapMinor: 0,
      providerCapMinor: null,
      productionCostMinor: null,
    },
    assets: [],
  };
}
export function demoRecords(): ExecutionRecord[] {
  const pricing = demoStudyCandidates[0];
  const plan: Plan = {
    ...blankPlan("demo"),
    title: "Check five price surfaces",
    objective: "Verify consistency with the confirmed €80 offer before customer research",
    rationale: pricing.evidence,
    hypothesis: "",
    primaryMetric: "5 of 5 selected price surfaces match the confirmed €80 offer",
    evidence: [
      {
        id: "pricing-current",
        title: "Confirmed €80 offer",
        detail: "Founder brief confirms the current desk kit price is €80.",
        source: "Fieldwork synthetic founder brief",
        recordedAt: "2026-08-31",
      },
      {
        id: "pricing-website",
        title: "Older €72 page",
        detail:
          "Historical website excerpt conflicts with the current price; retained as earlier evidence.",
        source: "Fieldwork synthetic website",
        recordedAt: "2026-08-20",
      },
    ],
    counterevidence: pricing.counterevidence,
    informationValue: "Resolve operational uncertainty before studying customer comprehension",
    prerequisites:
      "Confirm five surfaces: product page, cart, checkout, confirmation email, and FAQ. The current founder brief governs price; retain the older €72 source.",
    guardrails: pricing.guardrails,
    stopConditions: pricing.stop,
    channel: "Website and lifecycle email",
    audience: "Independent professionals working from home",
    offer: "Desk kit €80",
    destination: "https://fieldwork.example/desk-kit",
    decisionId: "offer-clarity",
    campaignId,
    baseline: "One retained source lists €72; current authority confirms €80",
    sampleRequirements: "Five selected surfaces",
    measurementWindow: "One documented verification session",
    dueDate: "2026-09-08",
    scope: {
      ...blankPlan("demo").scope,
      period: "September 2026 scenario; independent of August business and chart samples",
    },
  };
  const study: Plan = {
    ...plan,
    title: "Five-customer interview study",
    objective: "Explore how customers understand the desk kit and its price",
    hypothesis: demoStudyCandidates[1].hypothesis,
    methodology: "qualitative",
    primaryMetric: "Interview guide completed with five eligible consenting customers",
    prerequisites:
      "Complete the price-surface check, recruit five eligible customers, and approve a consent-based guide",
    guardrails: demoStudyCandidates[1].guardrails,
    sampleRequirements: "Five eligible interview participants; qualitative scope only",
    scope: {
      ...plan.scope,
      units: "Interviews and recurring themes",
      attribution: "Qualitative observation; no causal effect estimate",
    },
  };
  const campaign: Plan = {
    ...plan,
    title: "Fieldwork offer clarity campaign",
    objective: "Prepare consistent offer material and a bounded research programme",
    methodology: "exploratory",
    campaignId: null,
    account: "Synthetic Meta account DEMO-01; not connected",
    channel: "Website, email, Meta catalogue",
    positioning: "Reusable everyday desk essentials",
    tracking: "UTM specification pending; no attribution connection",
    primaryMetric: "Reviewed campaign package",
    budget: {
      lifetimeMinor: 3000,
      dailyMinor: 3000,
      allocatedMinor: 3000,
      authorityCapMinor: 3000,
      providerCapMinor: null,
      productionCostMinor: null,
    },
    assets: [
      {
        id: "creative-a",
        name: "Creative A",
        hook: "Your desk, ready for focus",
        angle: "Focus",
        claim: "Three everyday essentials",
        offer: "Complete kit €80",
        format: "image",
        cta: "Explore the kit",
        audience: plan.audience,
        channel: "Meta",
        concept: "Product-first desk kit",
        copy: "Desk mat, reusable planning pad and cable organiser. Complete kit €80.",
        assetUrl: "/fieldwork/desk-kit.svg",
        destinationVersion: "Landing page draft v1",
        rights: "review_required",
      },
      {
        id: "creative-b",
        name: "Creative B",
        hook: "A reusable setup for your workday",
        angle: "Everyday usefulness",
        claim: "One kit, three essentials",
        offer: "€80, delivery shown at checkout",
        format: "image",
        cta: "See what is included",
        audience: plan.audience,
        channel: "Meta",
        concept: "Workday-first scene",
        copy: "One desk kit. Three everyday essentials. €80, delivery shown at checkout.",
        assetUrl: "/fieldwork/workspace-cover.svg",
        destinationVersion: "Landing page draft v1",
        rights: "review_required",
      },
    ],
  };
  const experiment: Plan = {
    ...plan,
    title: "Compare two offer messages",
    objective: "Design a controlled customer-comprehension comparison",
    hypothesis:
      "Explicitly listing kit contents may reduce offer misunderstanding in the defined audience",
    methodology: "controlled",
    primaryMetric: "Correct kit-and-price comprehension after assigned message",
    baseline: "Creative A",
    assignment: "Random assignment required; method not yet reviewed",
    sampleRequirements:
      "A justified sample plan is still needed; no sample-size calculation supplied",
    measurementWindow: "Must be specified before launch",
    contaminationRisks: "Participants seeing both messages; prior familiarity",
    assets: campaign.assets,
    scope: {
      ...plan.scope,
      units: "Eligible participants and correct responses",
      attribution: "Controlled design proposal only; no observations recorded",
    },
  };
  return [
    [pricingId, "operational_verification", plan],
    [interviewId, "research_study", study],
    [campaignId, "campaign", campaign],
    [experimentId, "experiment", experiment],
  ].map(([id, type, p]) =>
    applyCommand(
      null,
      { type: "create", workType: type as ExecutionRecord["workType"], plan: p as Plan },
      demoActor,
      id as string,
      `seed:${id}`,
      "2026-09-07T07:00:00.000Z",
    ),
  );
}
