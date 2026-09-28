// Imported only by the explicitly labelled preview and disposable tests.
import { intelligenceSample } from "@/lib/operator/intelligence-sample";
import { newPriority } from "./model";
import {
  sections,
  type Choice,
  type Cycle,
  type ProposalInput,
  type Reference,
  type StrategyView,
} from "./contracts";

export function strategySample(): StrategyView {
  const references: Reference[] = intelligenceSample.records.map((r) => ({
    id: r.id,
    title: r.title,
    detail: r.description,
    version: r.updated || "sample",
    kind: r.kind,
    href: `/preview/intelligence?section=${r.kind === "gap" ? "gaps" : r.kind === "assumption" ? "assumptions" : r.kind === "knowledge" ? "knowledge" : "graph"}&selected=${r.id}`,
  }));
  const at = "2026-09-25T09:00:00.000Z";
  const values: Choice["values"][] = [
    {
      Outcome: "Improve first-use success",
      Explanation: "Help more students reach a meaningful practice result in their first session.",
      "Metric definition": "Share of new signups completing a first practice exercise",
      Baseline: "44%",
      Target: "60%",
      "Time frame": "Sep – Nov 2026",
      "Measurement source": "Sample analytics export",
      "Measurement window": "Sep 1–24, 2026 · new signups",
      "Measurement status": "Provisional: event coverage needs validation",
    },
    {
      Audience: "Students preparing for language exams",
      "Core problem": "They need structured practice and a trustworthy view of their progress.",
      Boundaries: "Independent learners preparing for IELTS, TOEFL or Duolingo English Test",
    },
    {
      Offer: "Exam-ready practice with visible progress",
      "Primary promise": "Personalised practice with actionable feedback",
      Differentiation: "Exam-specific exercises with a clear next step",
      "Message being tested": "Know what to practise next",
    },
    {
      Approach: "Organic discovery through search and education communities",
      "Primary channels": "High-intent exam preparation content",
      "Secondary channels": "Student communities and education partnerships",
      "Not prioritised": "Broad paid acquisition until activation measurement is reliable",
    },
    {
      Budget: "Not set",
      Capacity: "2 commitments this cycle",
      "Hard limits": "No external publishing or spending without separate approval",
      Preferences: "Prioritise measurement and first-session learning",
      Exclusions: "Enterprise sales and new exam formats this cycle",
    },
  ];
  const cycle: Cycle = {
    id: "sample-cycle",
    title: "Sep – Nov 2026",
    capacity: 2,
    nextReview: "2026-10-12",
    strategyVersion: 1,
    choices: sections.map((id, i) => ({
      id,
      version: 1,
      values: values[i],
      rationale:
        "Illustrative planning choice grounded in the linked sample context. Validate it against real customer evidence before use.",
      alternatives:
        "Broader language-learning positioning was considered; exam preparation gives this sample cycle a narrower scope.",
      evidenceIds: ["k1"],
      approvedAt: at,
      approvedBy: "Sample operator",
    })),
    drafts: [],
    stages: [],
    mainStageId: "activation",
    priorities: [],
    investigations: {},
    events: [],
    reviewedAt: {},
  };
  cycle.stages = ["Acquisition", "Activation", "Retention", "Paid conversion", "Expansion"].map(
    (title, i) => ({
      id: title.toLowerCase().replaceAll(" ", "-"),
      title,
      metric: [
        "Visitors",
        "First exercise completion",
        "D7 return",
        "Paying users",
        "Repeat usage",
      ][i],
      value: i === 1 ? "44%" : "",
      definition:
        i === 1 ? "New signups who complete a first practice exercise / all new signups" : "",
      window: i === 1 ? "Sep 1–24, 2026 · signup cohort" : "",
      measuredAt: i === 1 ? "2026-09-24" : "",
      assessment: i === 1 ? ("Provisional" as const) : ("Not measured" as const),
      observation:
        i === 1
          ? "The sample export reports 44% completion. Event coverage is unresolved, so the apparent constraint is provisional."
          : "No comparable measurement has been recorded for this stage.",
      evidenceIds: i === 1 ? ["activation-measurement"] : [],
      checks:
        i === 1
          ? "Validate the completion event; compare completion by device; measure time to first useful result."
          : "Define a stage metric, denominator and measurement window.",
      causes:
        i === 1
          ? [
              {
                id: "setup",
                title: "Setup friction",
                observation: "Sample onboarding feedback describes difficulty finishing setup.",
                rationale:
                  "A possible contributor. Feedback does not establish how often this occurs or prove a causal effect.",
                evidenceIds: ["activation-measurement", "a5"],
                checks: "Observe first-session setup and compare completion by device.",
              },
              {
                id: "guidance",
                title: "Unclear first action",
                observation: "The initial next step may be unclear to new users.",
                rationale: "Hypothesis requiring direct observation.",
                evidenceIds: ["k1"],
                checks: "Ask new students to complete a first exercise without assistance.",
              },
            ]
          : [],
    }),
  );
  const titles = [
    "Validate activation tracking",
    "Simplify first-use setup",
    "Improve onboarding guidance",
    "Expand SEO exam pages",
    "Explore partnerships with schools",
    "Investigate mobile activation",
    "Test paid acquisition",
    "Add speaking practice",
  ];
  const reasons = [
    "Illustrative rationale: validate the baseline before judging an onboarding change.",
    "Illustrative rationale: test whether fewer setup steps help students reach their first exercise.",
    "Illustrative decision: approve clearer first-step guidance once tracking can measure completion.",
    "Illustrative rationale: revisit search expansion after the core practice experience is measurable.",
    "Illustrative question: would school partnerships reach exam learners at an acceptable cost?",
    "Illustrative question: do mobile users leave setup more often than desktop users? Compare like-for-like cohorts.",
    "Illustrative rationale: establish conversion and cost measurement before testing paid acquisition.",
    "Illustrative question: does speaking practice address an unmet exam-preparation need? Gather user evidence before scoping it.",
  ];
  cycle.priorities = titles.map((title, i) => {
    const input: ProposalInput = {
      title,
      outcome:
        i === 0
          ? "Make activation measurable"
          : i < 3 || i === 5
            ? "Improve first-session completion"
            : "Assess the next growth opportunity",
      why: reasons[i],
      measurement:
        i === 0
          ? "All key completion events verified against source records"
          : "Compare completion using the reviewed metric definition",
      stageId: i < 3 || i === 5 ? "activation" : "acquisition",
      evidenceIds: i < 3 ? ["activation-measurement", "a5"] : ["k1"],
      evidenceAssessment:
        i === 0
          ? "Measurement gap recorded; causal impact unassessed"
          : "Provisional; unresolved assumptions remain",
      impact: "Estimated improvement is not quantified. Establish a reliable baseline first.",
      effort: i === 0 ? "Low · 1–2 weeks (estimate)" : "Medium · scope review needed",
      cost: "Not estimated",
      timeToLearn: i === 0 ? "One week of validated events" : "Not estimated",
      tradeoffs:
        i === 0
          ? "Enables reliable decisions; does not directly remove setup friction."
          : "Uses capacity that could otherwise improve the core practice experience.",
      alternatives: "Keep the current experience and gather more evidence first.",
      dependencies: i === 1 || i === 2 ? ["p1"] : [],
      prerequisites: "",
    };
    const p = newPriority(input, `p${i + 1}`, 1);
    p.rank = i + 1;
    p.orderReason =
      "Sample recommendation: establish measurement before testing setup changes. Remaining options are provisional.";
    p.state =
      i < 2
        ? "Approved"
        : i === 2
          ? "Ready to decide"
          : i === 3 || i === 4 || i === 6
            ? "Deferred"
            : "Needs evidence";
    p.reason =
      i < 2
        ? "Sample approval: focus this cycle on first-use success."
        : p.state === "Deferred"
          ? "Activation measurement takes precedence this cycle."
          : "";
    p.reconsider =
      p.state === "Deferred" ? "Reconsider after activation measurement is validated" : "";
    p.evidenceVersions = Object.fromEntries(
      p.evidenceIds.map((id) => [id, references.find((r) => r.id === id)!.version]),
    );
    if (i < 2)
      p.commitment = {
        horizon: i === 0 ? "Now" : "Next",
        owner: i === 0 ? "Product" : "",
        condition: i === 0 ? "" : "Tracking is validated",
        executionId: "",
        implementation: i === 0 ? "In progress" : "Not started",
        outcomeReview: "Not due",
        outcome: "",
        checkpoint: i === 0 ? "Review activation event coverage" : "",
        checkpointDate: i === 0 ? "2026-10-10" : "",
        checkpointDecision:
          i === 0 ? "Decide whether the baseline is reliable enough to test setup changes" : "",
      };
    return p;
  });
  cycle.events = [
    {
      id: "sample-event",
      at,
      actor: "Sample operator",
      action: "decide",
      target: "priority:p1",
      detail: "Approved tracking validation; allocated it to the current cycle.",
      strategyVersion: 1,
      evidenceIds: ["activation-measurement"],
    },
  ];
  return {
    state: {
      schemaVersion: 1,
      tenantId: "sample",
      businessId: "sample",
      revision: 1,
      cycles: [cycle],
    },
    context: intelligenceSample,
    references,
    actor: { id: "Sample operator", role: "owner", tenantId: "sample", businessId: "sample" },
    readOnly: false,
    sample: true,
    execution: [],
    availableRuns: [],
  };
}
