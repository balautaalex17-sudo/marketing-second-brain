import { currentVersion, type ExecutionRecord, type Command } from "@/lib/execution/contracts";
import { JudgmentError, type JudgmentRun } from "./contracts";

export function compileLearningCandidate(
  run: JudgmentRun,
  record: ExecutionRecord,
  evidenceId: string,
): Command {
  const interpretation = run.proposal?.outcomeInterpretations.find(
    (i) => i.resultEvidenceId === evidenceId,
  );
  const evidence = run.context.evidence.find(
    (e) => e.id === evidenceId && e.kind === "result_observation",
  );
  const result = record.results.at(-1);
  if (
    run.status !== "ready_for_review" ||
    !interpretation ||
    !evidence ||
    !result ||
    evidence.sourceId !== result.id ||
    record.tenantId !== run.tenantId ||
    record.businessId !== run.businessId
  )
    throw new JudgmentError(
      "LEARNING_SCOPE_INVALID",
      "The interpretation must refer to this business's exact current result.",
    );
  if (
    !record.reviews.some(
      (r) => r.type === "result" && r.targetId === result.id && r.decision === "approved",
    )
  )
    throw new JudgmentError(
      "RESULT_REVIEW_REQUIRED",
      "Review the exact recorded result before creating a learning candidate.",
    );
  const plan = currentVersion(record).plan;
  return {
    type: "learning",
    learning: {
      statement: interpretation.proposedLesson,
      evidence: `Original result ${result.id}; AI interpretation run ${run.id}. Delivery: ${interpretation.delivery}. Observed performance: ${interpretation.observedPerformance}. Causal effect: ${interpretation.causalEffectEvidenceId ?? "not established"}. Uncertainty: ${interpretation.uncertainty}`,
      counterevidence:
        interpretation.confounders.join("; ") ||
        "No confounders identified; absence is not evidence of causality",
      conditions: `${interpretation.conditions}. Audience: ${plan.audience}. Channel: ${plan.channel}. Offer: ${plan.offer}. Period: ${result.period}`,
      applicabilityLimits: interpretation.applicabilityLimits,
      replication: "replication_needed",
    },
  };
}
