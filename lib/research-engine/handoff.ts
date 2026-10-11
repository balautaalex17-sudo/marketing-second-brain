import { blankPlan } from "@/lib/execution/demo";
import { planSchema } from "@/lib/execution/contracts";
import type { ResearchRun } from "./contracts";

/** Creates an experiment design in the existing workflow. Its budget and authority stay at zero. */
export function experimentProposal(
  run: ResearchRun,
  candidateId: string,
  version: number,
  mode: "authenticated" | "demo" = "authenticated",
) {
  const candidate = run.candidates.find((c) => c.id === candidateId && c.version === version);
  if (!candidate || !["ready", "needs_evidence"].includes(run.status) || run.phase !== "complete")
    throw new Error("The evaluated candidate version is unavailable.");
  const plan = blankPlan(mode);
  plan.title = candidate.title;
  plan.objective = run.brief?.decision ?? run.policy.objective;
  plan.hypothesis = candidate.mechanism;
  plan.rationale = `${candidate.advantage}\nProfit mechanism: ${candidate.profitMechanism}`;
  plan.evidence = [...new Set([...candidate.evidenceIds, ...candidate.opposingEvidenceIds])].map(
    (id) => {
      const evidence = run.context.evidence.find((e) => e.id === id);
      if (!evidence) throw new Error("Candidate evidence is no longer available.");
      return {
        id: evidence.id,
        title: evidence.content.slice(0, 160),
        detail: evidence.content.slice(0, 3000),
        source: evidence.locator || evidence.sourceId,
        recordedAt: evidence.retrievedAt,
      };
    },
  );
  plan.counterevidence =
    candidate.opposingEvidenceIds.join(", ") ||
    "No opposing evidence identified; absence is not disproof.";
  plan.unknowns =
    [...candidate.assumptions, ...run.gaps].join("\n").slice(0, 3000) ||
    "The effect of the proposed intervention has not been observed.";
  plan.informationValue = candidate.test.description;
  plan.primaryMetric = candidate.test.metric;
  plan.baseline = candidate.test.baseline;
  plan.audience = candidate.customer;
  plan.offer = candidate.intervention;
  plan.prerequisites =
    candidate.requirements.join("\n").slice(0, 3000) ||
    "Review measurement and delivery requirements";
  plan.stopConditions = candidate.test.stoppingRule;
  plan.measurementWindow = candidate.test.duration;
  plan.assignment = candidate.test.design;
  plan.methodology = "exploratory";
  plan.evidenceState = candidate.opposingEvidenceIds.length
    ? "conflicting"
    : candidate.evidenceIds.length
      ? "current"
      : "unknown";
  plan.decisionId = `research-engine:${run.id}:${candidate.id}:v${candidate.version}`;
  plan.owner = run.actorId;
  plan.scope.dataset = "Saved commercial research evidence";
  plan.scope.period = run.policy.horizon;
  plan.scope.limitations =
    "AI-generated experiment proposal. Research ranking is not probability of profit. Complete and review the measurement design through the governed Experiment Ledger before launch.";
  return planSchema.parse(plan);
}
