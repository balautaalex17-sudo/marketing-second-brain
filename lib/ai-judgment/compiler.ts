import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import { planSchema, type Actor, type ExecutionRecord } from "@/lib/execution/contracts";
import { applyCommand } from "@/lib/execution/workflow";
import { JudgmentError, type JudgmentRun } from "./contracts";
import { strategyCreative } from "@/lib/creative/strategy";

export function stableWorkId(run: JudgmentRun): string {
  const h = sha256Canonical({
    run: run.id,
    candidate: run.proposal?.selection.candidateId,
    compiler: "guided-judgment.1",
  });
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
/** Compiles a proposal into the EXISTING unapproved work record, never a launch authorization. */
export function compileGuidedWork(run: JudgmentRun, actor: Actor, now: string): ExecutionRecord {
  if (run.status !== "ready_for_review" || !run.proposal || !run.assessment)
    throw new JudgmentError(
      "REVIEW_INCOMPLETE",
      "Complete the proposal's evidence review before preparing work.",
    );
  if (
    actor.mode !== "authenticated" ||
    actor.tenantId !== run.tenantId ||
    actor.businessId !== run.businessId ||
    actor.role === "viewer"
  )
    throw new JudgmentError("ACCESS_DENIED", "Current business write access is required.");
  const p = run.proposal;
  const c = p.candidates.find((c) => c.id === p.selection.candidateId)!;
  if (c.workType === "experiment" || c.experimentIntent !== "none")
    throw new JudgmentError(
      "LEDGER_REQUIRED",
      "This is an experiment. Complete its supported operational and numerical design, then use the atomic Ledger compiler; it cannot become guided operational work.",
    );
  if (c.workType === "maintain" || c.workType === "wait")
    throw new JudgmentError(
      "NO_NEW_WORK",
      "This recommendation requires no new work record. Retain it for review and revisit at the stated condition.",
    );
  const supported = new Set(
    run.assessment.claims.filter((a) => a.status === "supported").map((a) => a.claimId),
  );
  if (
    run.assessment.uncataloguedMaterialAssertions.length ||
    run.assessment.objections.some((o) => o.material) ||
    p.claims.some(
      (claim) =>
        ["business_fact", "external_fact", "observation"].includes(claim.kind) &&
        !supported.has(claim.id),
    )
  )
    throw new JudgmentError(
      "UNSUPPORTED_WORK",
      "Unresolved factual claims cannot be compiled into work.",
    );
  const id = stableWorkId(run);
  const sourceIds = [
    ...new Set([
      ...c.evidenceIds,
      ...p.claims
        .filter((cl) => c.materialClaimIds.includes(cl.id))
        .flatMap((cl) => cl.evidenceIds),
    ]),
  ];
  const memory = p.memoryConsideration.find((m) => m.effect === "changes_decision");
  const plan = planSchema.parse({
    title: c.title,
    objective: c.objective,
    hypothesis: c.mechanism,
    rationale: `${p.selection.whyThis}\nWhy now: ${p.selection.whyNow}\nStrongest alternative: ${p.selection.whyNotAlternative}`,
    evidence: sourceIds.map((id) => {
      const e = run.context.evidence.find((e) => e.id === id)!;
      return {
        id,
        title: e.kind.replaceAll("_", " "),
        detail: e.content.slice(0, 3900),
        source: e.locator,
        recordedAt: e.sourceDate ?? "Unknown source date",
      };
    }),
    counterevidence:
      p.mechanisms.flatMap((m) => m.opposingEvidenceIds).join(", ") ||
      "No opposing evidence retrieved; absence is not proof",
    unknowns:
      [...c.unresolvedDetails, ...p.selection.winningAssumptions].join("\n") ||
      "Review assumptions in the linked judgment",
    informationValue: c.nextDecision,
    primaryMetric: c.successObservation,
    secondaryMetrics: "",
    guardrails: c.risks.join("\n"),
    prerequisites: [
      ...c.dependencies,
      "Human review of exact draft, scope, claims, costs and permissions",
    ].join("\n"),
    prerequisitesResolved: false,
    stopConditions: c.disconfirmingResult,
    evidenceState: run.context.conflicts.length ? "conflicting" : "current",
    measurementHealth: "review_required",
    channel: c.channel ?? "Unspecified; resolve before execution",
    audience: c.audience ?? "",
    destination: c.executionBrief.destination ?? "",
    account: "",
    positioning: p.strategicThesis.promise,
    offer: p.businessBrief.find((b) => b.field === "offer")?.value ?? "",
    tracking: "Completion observations only; causal effects require a supported design",
    owner: "Unassigned; operator review required",
    dueDate: "",
    scheduleStart: "",
    scheduleEnd: "",
    timezone: "UTC",
    campaignId: null,
    decisionId: `ai-judgment:${run.id}`,
    sourceLearningId: memory?.evidenceId ?? "",
    methodology: c.workType === "research_study" ? "qualitative" : "operational_check",
    baseline: "",
    assignment: "",
    sampleRequirements: "",
    measurementWindow: "",
    contaminationRisks: p.selection.interactions.join("\n"),
    delayedOutcomes: p.uncertainty.measurementLimits,
    scope: {
      dataset: "AI recommendation over permitted business records",
      period: `Evidence retrieved ${run.createdAt}`,
      currency: "XXX",
      units: "Completion observations",
      status: "operator_reported",
      attribution: "None; preparation and delivery are not causal effectiveness",
      limitations:
        "Unknown currency and budgets stay unset. Review before any execution. AI semantic assessment is fallible.",
    },
    budget: {
      lifetimeMinor: null,
      dailyMinor: null,
      allocatedMinor: null,
      authorityCapMinor: null,
      providerCapMinor: null,
      productionCostMinor: null,
    },
    assets: c.executionBrief.draft
      ? [
          {
            id: `${id}:draft`,
            name: c.title,
            hook: c.executionBrief.message ?? "",
            angle: c.mechanism,
            claim: p.claims
              .filter(
                (cl) => c.executionBrief.proofClaimIds.includes(cl.id) && supported.has(cl.id),
              )
              .map((cl) => cl.statement)
              .join("\n"),
            offer: p.businessBrief.find((b) => b.field === "offer")?.value ?? "",
            format: "copy",
            cta: "",
            audience: c.audience ?? "",
            channel: c.channel ?? "",
            concept: c.executionBrief.concept ?? "",
            copy: c.executionBrief.draft,
            assetUrl: "",
            destinationVersion: "",
            rights: "review_required",
            creative: strategyCreative(c, p, run),
          },
        ]
      : [],
  });
  return applyCommand(null, { type: "create", workType: c.workType, plan }, actor, id, id, now);
}
