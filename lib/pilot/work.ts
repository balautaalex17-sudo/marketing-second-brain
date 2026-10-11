import "server-only";
import pilot from "@/data/business-pilots/nexas-work.json";
import { blankPlan } from "@/lib/execution/demo";
import { planSchema } from "@/lib/execution/contracts";
// Business configuration lives in data, not shared decision logic. Adding a business adds a profile.
const pilotProfiles = [pilot];
export function assignedPilot(businessId: string) {
  let assignments: Record<string, string> = {};
  try {
    assignments = JSON.parse(process.env.BUSINESS_PILOT_ASSIGNMENTS ?? "{}");
  } catch {
    return null;
  }
  const profile = pilotProfiles.find((p) => p.id === assignments[businessId]);
  return profile
    ? {
        id: profile.id,
        businessName: profile.businessName,
        asOf: profile.asOf,
        reviewConclusion: profile.reviewConclusion,
      }
    : null;
}
export function pilotWorkPlan(profileId: string) {
  const profile = pilotProfiles.find((p) => p.id === profileId);
  if (!profile) throw new Error("Pilot profile unavailable.");
  return planSchema.parse({
    ...blankPlan("authenticated"),
    title: `${profile.businessName}: verify a bounded paid offer`,
    objective: profile.objective,
    hypothesis: profile.offerHypothesis,
    rationale: profile.whyThisHypothesis,
    evidence: profile.sources,
    counterevidence:
      "No paid-demand or unit-cost evidence was supplied. Historical classroom strategy remains an alternative, not a validated winner.",
    unknowns: profile.unknowns.join("\n"),
    informationValue: profile.firstQuestion,
    primaryMetric:
      "Sandbox payment grants the exact pack once; replay, quota, expiry and refund checks pass",
    guardrails:
      "No production billing changes, provider charges, customer contact, public content or advertising in this work. No student data in creative prompts.",
    prerequisites:
      "Authorize the exact offer, limits, price and sandbox billing implementation. Verify the writing flow and cost before marketing it.",
    stopConditions:
      "Payment/access mismatch, duplicate entitlement, unknown cost coverage or missing consent",
    evidenceState: "current",
    measurementHealth: "review_required",
    channel: "Private product and economics verification",
    audience: profile.payerHypothesis,
    destination: profile.destination,
    offer: profile.offerHypothesis,
    tracking:
      "attributed_arrival -> signup -> first_relevant_completion -> checkout_started -> paid_access_granted -> repeat_use / renewal. Day-seven return is a separate mature-cohort outcome. Unknown attribution stays unknown.",
    scope: {
      dataset: "Owner-confirmed payment-readiness fact and source audit; no customer export",
      period: profile.asOf,
      currency: "XXX",
      units: "Verified checks; payments and costs unknown",
      status: "operator_reported",
      attribution: "No attributed or incremental outcomes observed",
      limitations:
        "No live financial records, feedback generation or paid purchase tested. No profitability claim.",
    },
    decisionId: `pilot-profile:${profile.id}`,
    assets: [],
  });
}
