import { demoEvidence } from "./demo-fixtures";
import { demoStudyCandidates } from "./demo-studies";

// A reading of the existing business fixture, separate from the marketing chart samples.
// The conflict is supported; its effect on growth remains an untested hypothesis.
export const growthStudy = demoStudyCandidates[0];
// Content is separate from the reusable visual mechanisms.
export const growthVisuals = {
  stages: [
    { label: "Discovery" },
    { label: "Offer clarity", issue: "The older page and current brief show different prices." },
    { label: "Decision" },
  ],
  steps: [
    {
      label: "Change",
      summary: "Align the message",
      detail:
        "Present the confirmed offer consistently. Keep the actual price and advertising spend fixed.",
    },
    {
      label: "Test",
      summary: "Review five surfaces",
      detail:
        "Agree which customer-facing surfaces to check, then compare each with the current authoritative offer.",
    },
    {
      label: "Measure",
      summary: "5 of 5 agree",
      detail:
        "Success means all five reviewed surfaces match. This does not establish a growth uplift.",
    },
  ],
  before: {
    label: "Earlier source",
    statement: "Older page lists €72",
    source: "Retained website excerpt",
    date: "20 Aug 2026",
  },
  after: {
    label: "New confirmation",
    statement: "Brief confirms €80",
    source: "Synthetic founder brief",
    date: "31 Aug 2026",
  },
} as const;
export const growthEvidence = demoEvidence.filter((item) =>
  ["pricing-current", "pricing-website", "audience", "costs"].includes(item.id),
);
export const evidenceChecks = [
  {
    id: "source",
    label: "Sources",
    state: "Traceable",
    broken: false,
    title: "Two sources, one price conflict",
    detail:
      "The founder brief confirms €80. The older website excerpt says €72. Both records are retained so the disagreement can be reviewed.",
    evidenceIds: ["pricing-current", "pricing-website"],
  },
  {
    id: "freshness",
    label: "Freshness",
    state: "Snapshot",
    broken: true,
    title: "Recorded dates, not live freshness",
    detail:
      "The website excerpt is dated 20 August 2026 and the founder confirmation 31 August 2026. There is no live page check establishing what customers see now.",
    evidenceIds: ["pricing-website", "pricing-current"],
  },
  {
    id: "coverage",
    label: "Coverage",
    state: "Incomplete",
    broken: true,
    title: "Customer response is still missing",
    detail:
      "There are no customer-comprehension results or controlled experiment outcomes establishing a growth effect. Missing fulfillment costs also prevent a profit-based spending decision.",
    evidenceIds: ["costs", "audience"],
  },
  {
    id: "agreement",
    label: "Agreement",
    state: "Conflict",
    broken: true,
    title: "The offer records disagree",
    detail:
      "The €80 founder confirmation does not automatically update or invalidate the older €72 page. Review current price surfaces before claiming that the inconsistency has been resolved.",
    evidenceIds: ["pricing-current", "pricing-website"],
  },
] as const;

export const nextMoves = [
  {
    id: "now",
    label: "Now",
    title: "Check five price surfaces",
    body: "Confirm the current offer, agree which five customer-facing surfaces are in scope, and review their displayed prices.",
    measure: "Success measure: 5 of 5 reviewed surfaces match the confirmed offer.",
  },
  {
    id: "works",
    label: "If it works",
    title: "Test understanding next",
    body: "If the consistency check passes, use the existing five-customer interview study to find out whether people understand the offer. Consistency alone does not prove conversion uplift.",
    measure: "Next evidence: customer explanations of the kit, price, and included items.",
  },
  {
    id: "does-not",
    label: "If it doesn’t",
    title: "Resolve the conflicting source",
    body: "If current authoritative prices still disagree, pause the review and reconcile the offer with the business owner. Do not compensate by changing spend or the actual price.",
    measure: "Stop condition: an unresolved current price conflict.",
  },
] as const;
