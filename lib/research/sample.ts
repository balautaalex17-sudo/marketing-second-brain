// Synthetic records used only by the existing preview environment and disposable checks.
import { strategySample } from "@/lib/strategy/sample";
import { blankResearch, newResearch, type ResearchKind } from "./contracts";
export function researchSample() {
  const view = strategySample();
  const at = "2026-09-27T10:00:00.000Z";
  const make = (kind: ResearchKind, id: string, title: string) =>
    newResearch({ ...blankResearch(kind), title }, id, "sample-owner", at);
  const question = make(
    "question",
    "rq-premium",
    "Do advanced learners value personalised speaking feedback?",
  );
  Object.assign(question, {
    origin: "Assumption",
    why: "Determine whether expert feedback belongs in the premium offer.",
    area: "Offer & positioning",
    evidenceIds: ["a1"],
    targetSources: 4,
    nextAction: "Complete concept interviews and compare responses with observed usage.",
    unknowns: ["Willingness to pay has not been observed directly."],
  });
  const measurement = make(
    "question",
    "rq-activation",
    "What counts as a successful first practice session?",
  );
  Object.assign(measurement, {
    origin: "Gap",
    why: "Define an activation metric before comparing onboarding changes.",
    area: "Activation & retention",
    targetSources: 3,
    evidenceIds: ["k1"],
    status: "Waiting on evidence",
  });
  const signal = make(
    "signal",
    "signal-speaking",
    "Exam speaking practice is a topic to investigate",
  );
  Object.assign(signal, {
    origin: "Market",
    signalType: "Demand",
    why: "Could inform a focused acquisition experiment.",
    area: "Acquisition",
    source: "Synthetic search research notes",
    observedAt: "2026-09-25",
    potential: "High",
    confidence: "Low",
    direction: "Not assessed",
    nextAction: "Collect a comparable search series before describing growth.",
    unknowns: ["No measured search trend is connected."],
  });
  const priceSignal = make(
    "signal",
    "signal-pricing",
    "Premium tutoring has a different pricing model",
  );
  Object.assign(priceSignal, {
    origin: "Competitor",
    signalType: "Pricing",
    area: "Offer & positioning",
    status: "Watch",
    source: "Synthetic competitor review",
    observedAt: "2026-09-24",
    potential: "Medium",
    why: "Compare value and billing periods before testing a price.",
    linkedIds: ["competitor-tutor"],
  });
  const student = make("segment", "segment-exam", "Exam-preparing students");
  Object.assign(student, {
    origin: "Customer",
    area: "Target customer",
    status: "High relevance",
    potential: "High",
    confidence: "Medium",
    why: "Their time-bound goals align with structured practice and visible progress.",
    needs: ["Exam-specific practice", "Clear study plans", "Actionable speaking feedback"],
    pains: ["Unclear where to start", "Hard to assess progress"],
    behaviours: ["Study in short sessions", "Compare alternatives before subscribing"],
    unknowns: ["Preferred study format", "Price sensitivity"],
    nextAction: "Validate preferred formats through targeted interviews.",
  });
  const advanced = make("segment", "segment-advanced", "Advanced learners");
  Object.assign(advanced, {
    origin: "Customer",
    area: "Target customer",
    needs: ["Actionable speaking feedback", "Natural conversation"],
    pains: ["Hard to assess progress"],
    linkedIds: [question.id],
    unknowns: ["Demand beyond exam preparation"],
  });
  const competitor = make("competitor", "competitor-general", "General language platform");
  Object.assign(competitor, {
    origin: "Competitor",
    focus: "Broad language learning",
    price: "Not verified",
    strengths: ["Wide exercise catalogue"],
    weaknesses: ["Exam feedback requires investigation"],
    positioning: "Accessible daily practice",
    why: "Understand where specialised practice could add value.",
    area: "Offer & positioning",
    source: "Illustrative competitor profile",
    observedAt: "2026-09-24",
  });
  const tutor = make("competitor", "competitor-tutor", "Live tutoring alternative");
  Object.assign(tutor, {
    origin: "Competitor",
    focus: "Individual conversation",
    price: "Varies by tutor; not verified",
    strengths: ["Personal feedback"],
    weaknesses: ["Scheduling friction"],
    positioning: "Learning with a tutor",
    area: "Offer & positioning",
    source: "Illustrative competitor profile",
    observedAt: "2026-09-24",
  });
  const finding = make("finding", "finding-feedback", "Learners ask for clearer speaking feedback");
  Object.assign(finding, {
    origin: "Customer",
    summary:
      "In this illustrative interview example, learners describe a need for specific corrections and a next practice step.",
    area: "Target customer",
    source: "Synthetic interview notes",
    observedAt: "2026-09-25",
    evidenceIds: ["k1"],
    linkedIds: [question.id, student.id, advanced.id],
    stance: "Supporting",
    status: "Validated",
    validatedAt: at,
    validatedBy: "sample-owner",
    reviewReason: "Illustrative review for the sample workspace",
    confidence: "Medium",
    unknowns: ["Interview intent is not a purchase."],
  });
  const contrary = make("finding", "finding-time", "Some learners prefer independent practice");
  Object.assign(contrary, {
    origin: "Customer",
    summary:
      "The sample includes a conflicting preference for asynchronous, self-directed practice.",
    source: "Synthetic interview notes",
    observedAt: "2026-09-26",
    evidenceIds: ["k1"],
    linkedIds: [question.id, student.id],
    stance: "Contradictory",
  });
  const opportunity = make(
    "opportunity",
    "opportunity-premium",
    "Personalised speaking feedback for advanced learners",
  );
  Object.assign(opportunity, {
    origin: "Customer",
    area: "Offer & positioning",
    why: "Test whether specific feedback creates enough value to support a focused offer.",
    linkedIds: [question.id, finding.id, contrary.id],
    potential: "High",
    status: "Ready",
    assumptions: ["Learners will pay for repeat feedback"],
    unknowns: ["Price sensitivity", "Delivery cost"],
    nextAction: "Validate pricing and delivery constraints before committing.",
  });
  const competitorFinding = make(
    "finding",
    "finding-competitor",
    "Tutoring combines personal feedback with scheduling constraints",
  );
  Object.assign(competitorFinding, {
    source: "Synthetic alternative review",
    observedAt: "2026-09-24",
    summary:
      "An asynchronous feedback format could address the scheduling constraint; this remains a hypothesis.",
    origin: "Competitor",
    linkedIds: [tutor.id],
    stance: "Unknown",
  });
  const competitorOpportunity = make(
    "opportunity",
    "opportunity-async",
    "Explore asynchronous exam feedback",
  );
  Object.assign(competitorOpportunity, {
    origin: "Competitor",
    linkedIds: [tutor.id, competitorFinding.id],
    area: "Product experience",
    potential: "Medium",
    why: "Investigate a format that works around learner schedules.",
  });
  view.state.cycles[0].research = [
    question,
    measurement,
    signal,
    priceSignal,
    student,
    advanced,
    competitor,
    tutor,
    finding,
    contrary,
    opportunity,
    competitorFinding,
    competitorOpportunity,
  ];
  // Fixtures use only references that exist in the shared Context sample.
  for (const item of view.state.cycles[0].research)
    item.evidenceIds = item.evidenceIds.filter((id) => view.references.some((r) => r.id === id));
  return view;
}
