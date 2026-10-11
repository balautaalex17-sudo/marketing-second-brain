import type { Evidence } from "@/lib/ai-judgment/contracts";
import type { Investigation, ResearchRun, Task } from "./contracts";

type SampleFinding = {
  id: string;
  kind: Investigation["claims"][number]["kind"];
  statement: string;
  source: string;
  sourceKind: Evidence["kind"];
  context: string;
  limitation: string;
  relatedEvidence?: string[];
  opposingEvidence?: string[];
};

// Authored examples for preview rendering, never imported into a connected business.
const groups: {
  id: string;
  capability: string;
  question: string;
  summary: string;
  gaps: string[];
  changedDecision: string;
  findings: SampleFinding[];
}[] = [
  {
    id: "market",
    capability: "market",
    question: "Where might an article-based language app fit among learning alternatives?",
    summary:
      "Illustrative category notes suggest a possible reading-led niche; market size and demand remain unknown.",
    gaps: [
      "No verified segment size or market growth data.",
      "No direct comparison of existing learning alternatives.",
    ],
    changedDecision: "Describe a narrow learning situation before estimating market opportunity.",
    findings: [
      {
        id: "learning-alternatives",
        kind: "observation",
        statement:
          "The illustrative category map separates habit apps, tutoring and reading-led practice.",
        source: "Illustrative category map",
        sourceKind: "public_source",
        context:
          "Fictional research notes organise language-learning alternatives by the job a learner wants to complete.",
        limitation:
          "The categories are authored examples, not an exhaustive or verified competitor scan.",
      },
      {
        id: "daily-habit-positioning",
        kind: "source_claim",
        statement:
          "Fictional positioning examples emphasise daily habits more than reading current stories.",
        source: "Illustrative positioning excerpts",
        sourceKind: "public_source",
        context:
          "Invented marketing excerpts contrast streak-based practice with reading topics a learner already follows.",
        limitation:
          "No real brand pages were reviewed, and message frequency does not establish demand.",
      },
      {
        id: "reading-led-position",
        kind: "interpretation",
        statement:
          "A useful first article may give the sample app a clearer entry point than a broad fluency promise.",
        source: "Illustrative positioning worksheet",
        sourceKind: "hypothesis",
        context:
          "A sample positioning exercise connects existing article and vocabulary features to one observable first-session outcome.",
        limitation:
          "The proposed position has not been tested against alternatives or customer expectations.",
        relatedEvidence: ["sample-activation"],
        opposingEvidence: ["sample-daily-habit-positioning"],
      },
      {
        id: "workplace-reading-segment",
        kind: "assumption",
        statement:
          "Learners who need English for work may prefer relevant articles over a generic lesson sequence.",
        source: "Illustrative segment hypothesis",
        sourceKind: "hypothesis",
        context:
          "The fictional scenario proposes workplace reading as a possible buying situation for the sample learning app.",
        limitation: "Segment size, urgency and willingness to pay are unknown.",
      },
    ],
  },
  {
    id: "distribution",
    capability: "distribution",
    question: "Which low-commitment discovery paths could explain the app's value?",
    summary:
      "Illustrative channel ideas connect a short learning demonstration to a useful first session.",
    gaps: [
      "No measured acquisition cost or channel conversion.",
      "Creator access and publishing permission are unconfirmed.",
    ],
    changedDecision:
      "Prepare a small demonstration and a measurement plan before choosing a channel or committing spend.",
    findings: [
      {
        id: "discovery-paths",
        kind: "observation",
        statement:
          "The sample channel map includes topic-led search, language creators and learner communities.",
        source: "Illustrative channel map",
        sourceKind: "professional_prior",
        context:
          "An authored worksheet lists possible discovery contexts for an article-based learning demonstration.",
        limitation:
          "These are possible channels; no reach, permission or acquisition performance has been verified.",
      },
      {
        id: "creator-demonstration",
        kind: "source_claim",
        statement:
          "Fictional creator briefs ask for a short example that shows a learner finishing something useful.",
        source: "Illustrative creator brief excerpts",
        sourceKind: "public_source",
        context:
          "Invented creator briefs request a visible article-to-vocabulary walkthrough and a clear learner outcome.",
        limitation: "No creator was contacted, and no partnership or publication is agreed.",
        relatedEvidence: ["sample-activation"],
      },
      {
        id: "reading-to-speaking-demo",
        kind: "prediction",
        statement:
          "An article-to-speaking demonstration could help feedback-seeking learners understand the proposed offer.",
        source: "Illustrative demonstration hypothesis",
        sourceKind: "hypothesis",
        context:
          "The fictional channel concept connects reading a short article to receiving a defined piece of speaking feedback.",
        limitation:
          "No demonstration has been published and no effect on qualified demand is measured.",
        relatedEvidence: ["sample-feedback"],
      },
      {
        id: "topic-search-intent",
        kind: "interpretation",
        statement:
          "Topic-led practice pages may match a more specific learning need than a general app landing page.",
        source: "Illustrative search-intent worksheet",
        sourceKind: "hypothesis",
        context:
          "A sample worksheet groups hypothetical queries around reading news, work vocabulary and short practice sessions.",
        limitation:
          "Search volume, ranking difficulty and customer intent have not been researched.",
      },
    ],
  },
  {
    id: "learner-journey",
    capability: "customers",
    question: "What might prevent a new learner from reaching a useful first-session outcome?",
    summary:
      "Illustrative learner notes identify starting difficulty, topic relevance and correction effort as open questions.",
    gaps: ["No observed onboarding sessions.", "No measured preference by learner proficiency."],
    changedDecision:
      "Use these examples to frame interview questions and define a first-session baseline.",
    findings: [
      {
        id: "starting-level-friction",
        kind: "observation",
        statement:
          "Illustrative onboarding notes show a learner hesitating over which article matches their level.",
        source: "Illustrative onboarding notes",
        sourceKind: "reviewed_observation",
        context:
          "An invented learner walkthrough includes uncertainty about article difficulty before starting a vocabulary exercise.",
        limitation:
          "This is a scripted example, not an observed user session or a measured failure rate.",
        relatedEvidence: ["sample-activation"],
      },
      {
        id: "topic-choice",
        kind: "interpretation",
        statement:
          "Choosing a familiar topic may help a new learner judge whether the reading experience is useful.",
        source: "Illustrative learner-needs worksheet",
        sourceKind: "hypothesis",
        context:
          "The fictional journey considers how topic familiarity could affect a learner's first impression of a reading task.",
        limitation: "The relationship between topic choice, completion and retention is untested.",
        relatedEvidence: ["sample-activation"],
      },
      {
        id: "correction-effort",
        kind: "assumption",
        statement:
          "Returning readers may accept a short speaking exercise when the correction process is clearly explained.",
        source: "Illustrative learner-effort hypothesis",
        sourceKind: "hypothesis",
        context:
          "An authored hypothesis links a short spoken response to a clearly scoped correction service.",
        limitation:
          "No learner has accepted the exercise, and comfort with voice recording is unknown.",
        relatedEvidence: ["sample-feedback"],
      },
    ],
  },
  {
    id: "offer",
    capability: "offer",
    question: "What would learners need to understand before committing to a feedback offer?",
    summary:
      "The illustrative offer needs a clear scope and delivery expectations before a paid-demand test.",
    gaps: [
      "No price or paid commitment tested.",
      "Feedback delivery time and cost remain unknown.",
    ],
    changedDecision: "Define the offer and review delivery capacity before asking for commitments.",
    findings: [
      {
        id: "bounded-feedback-offer",
        kind: "prediction",
        statement:
          "A clearly scoped feedback package could make customer commitments easier to interpret.",
        source: "Illustrative offer hypothesis",
        sourceKind: "hypothesis",
        context:
          "The invented offer specifies one short spoken response and defined feedback, with price and delivery time left undecided.",
        limitation:
          "No offer was published or purchased, and commercial impact remains unquantified.",
        relatedEvidence: ["sample-feedback"],
      },
      {
        id: "feedback-expectations",
        kind: "source_claim",
        statement:
          "Illustrative offer notes ask who provides the correction and when a learner receives it.",
        source: "Illustrative offer-review notes",
        sourceKind: "reviewed_observation",
        context:
          "Fictional objections focus on feedback quality, turnaround time and how corrections relate to the learner's goal.",
        limitation:
          "These are authored objections, not recorded customer interviews or evidence of willingness to pay.",
        relatedEvidence: ["sample-feedback"],
      },
    ],
  },
];

export function sampleFindings(at: string) {
  const evidence: Evidence[] = [];
  const tasks: Task[] = [];
  const investigations: ResearchRun["investigations"] = [];
  for (const group of groups) {
    const claims = group.findings.map((finding) => {
      const id = `sample-${finding.id}`;
      evidence.push({
        id,
        sourceId: id,
        sourceVersion: "illustrative-v1",
        dependenceKey: id,
        kind: finding.sourceKind,
        content: `Illustrative scenario only. ${finding.context}`,
        sourceDate: at,
        retrievedAt: at,
        validUntil: null,
        locator: finding.source,
        limitations: [
          "Synthetic test data. No real investigation or provider call occurred.",
          finding.limitation,
        ],
        tenantId: "sample",
        businessId: "sample",
      });
      return {
        id: finding.id,
        statement: finding.statement,
        kind: finding.kind,
        evidenceIds: [id, ...(finding.relatedEvidence ?? [])],
        opposingEvidenceIds: [...(finding.opposingEvidence ?? [])],
        geography: "Unspecified illustrative market",
        segment: "Illustrative adult language learners",
        limitations: ["Synthetic example; not verified research.", finding.limitation],
      };
    });
    const taskId = `sample-${group.id}-investigation`;
    tasks.push({
      id: taskId,
      phase: "investigate",
      capability: group.capability,
      question: group.question,
      status: "complete",
      evidenceIds: [
        ...new Set(claims.flatMap((claim) => [...claim.evidenceIds, ...claim.opposingEvidenceIds])),
      ],
      sourceUrls: [],
      completionCriteria:
        "Illustrative findings with visible limitations. No actual investigation occurred.",
      route: null,
      output: null,
      error: null,
      operationId: "sample-not-executed",
      reservedMicrousd: 0,
      receipt: null,
    });
    investigations.push({
      taskId,
      summary: group.summary,
      claims,
      gaps: [...group.gaps],
      changedDecision: group.changedDecision,
    });
  }
  return { evidence, tasks, investigations };
}

/** Fictional prior snapshots for preview history, never evidence of actual research activity. */
export function sampleHistory(latest: ResearchRun): ResearchRun[] {
  return [
    { day: "2026-09-28", market: 7, customers: 5 },
    { day: "2026-09-23", market: 6, customers: 3 },
    { day: "2026-09-18", market: 3, customers: 4 },
    { day: "2026-09-13", market: 4, customers: 2 },
    { day: "2026-09-08", market: 2, customers: 1 },
  ].map((cycle, index) => {
    const run = structuredClone(latest);
    run.id = `00000000-0000-4000-8000-${String(11 + index).padStart(12, "0")}`;
    run.createdAt = `${cycle.day}T10:00:00.000Z`;
    run.deadline = run.createdAt;
    run.triggerKey = `sample-history-${cycle.day}`;
    const remaining = { market: cycle.market, customers: cycle.customers };
    run.investigations = run.investigations.flatMap((investigation) => {
      const capability = run.tasks.find((task) => task.id === investigation.taskId)!.capability;
      const scope = ["market", "distribution"].includes(capability) ? "market" : "customers";
      const claims = investigation.claims.slice(0, remaining[scope]);
      remaining[scope] -= claims.length;
      return claims.length ? [{ ...investigation, claims }] : [];
    });
    run.tasks = run.tasks.flatMap((task) => {
      const investigation = run.investigations.find((item) => item.taskId === task.id);
      return investigation
        ? [
            {
              ...task,
              evidenceIds: [
                ...new Set(
                  investigation.claims.flatMap((claim) => [
                    ...claim.evidenceIds,
                    ...claim.opposingEvidenceIds,
                  ]),
                ),
              ],
            },
          ]
        : [];
    });
    const referencedIds = new Set([
      ...run.tasks.flatMap((task) => task.evidenceIds),
      ...run.candidates.flatMap((candidate) => [
        ...candidate.evidenceIds,
        ...candidate.opposingEvidenceIds,
      ]),
    ]);
    run.context.evidence = run.context.evidence
      .filter((record) => referencedIds.has(record.id))
      .map((record) => ({
        ...record,
        sourceDate: run.createdAt,
        retrievedAt: run.createdAt,
      }));
    return run;
  });
}
