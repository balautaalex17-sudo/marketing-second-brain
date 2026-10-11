import { qualityChecks } from "@/lib/creative/contracts";
import {
  commandSchema,
  currentVersion,
  type Actor,
  type Command,
  type ExecutionRecord,
  type Plan,
  type ReviewType,
  type State,
} from "./contracts";

export class WorkflowError extends Error {}
function requireRule(condition: unknown, message: string): asserts condition {
  if (!condition) throw new WorkflowError(message);
}
export function reviewTarget(record: ExecutionRecord, type: ReviewType): string {
  if (type === "result") return record.results.at(-1)?.id ?? "";
  if (type === "learning") return record.learnings.at(-1)?.id ?? "";
  return currentVersion(record).id;
}
export function hasApproval(record: ExecutionRecord, type: ReviewType): boolean {
  return (
    [...record.reviews]
      .reverse()
      .find(
        (r) =>
          r.version === currentVersion(record).number &&
          r.type === type &&
          r.targetId === reviewTarget(record, type),
      )?.decision === "approved"
  );
}
export function planReviews(record: ExecutionRecord): ReviewType[] {
  const plan = currentVersion(record).plan;
  return [
    record.workType === "campaign" || record.workType === "paid_media" ? "campaign_plan" : "study",
    ...(plan.assets.length ? ["creative" as const] : []),
    ...(plan.assets.some((a) => a.format === "landing_page") ? ["landing_page" as const] : []),
  ];
}
export function blockers(record: ExecutionRecord): string[] {
  const plan = currentVersion(record).plan;
  const reasons: string[] = [];
  if (record.mode === "authenticated" && record.workType === "experiment")
    reasons.push("Experiment launch requires the authoritative Ledger adapter; design approval does not authorise execution.");
  if (!plan.prerequisitesResolved)
    reasons.push("Resolve and record the prerequisites in a new version.");
  if (plan.evidenceState !== "current")
    reasons.push(`Evidence is ${plan.evidenceState}; review current sources.`);
  if (plan.measurementHealth !== "fit_for_completion_check")
    reasons.push("Define a trustworthy completion or measurement check.");
  if (!plan.evidence.length) reasons.push("Link the source evidence before execution.");
  if (
    record.reviews.some(
      (r) =>
        r.version === currentVersion(record).number &&
        r.decision === "approved" &&
        r.conditions.trim() &&
        !["result", "learning"].includes(r.type),
    )
  )
    reasons.push("Incorporate review conditions into a new version and request review again.");
  for (const type of [...planReviews(record), "execution" as const])
    if (!hasApproval(record, type))
      reasons.push(`${type.replaceAll("_", " ")} review is required for this exact version.`);
  const budget = plan.budget;
  if ((budget.lifetimeMinor ?? 0) > 0 && !hasApproval(record, "budget"))
    reasons.push("Separate budget review is required.");
  if (
    (budget.lifetimeMinor ?? 0) > 0 &&
    (budget.authorityCapMinor === null || budget.lifetimeMinor! > budget.authorityCapMinor)
  )
    reasons.push("Proposed spend exceeds or lacks an authority cap.");
  if (
    record.mode === "authenticated" &&
    (record.workType === "paid_media" ||
      record.workType === "campaign" ||
      (budget.lifetimeMinor ?? 0) > 0)
  )
    reasons.push(
      "Provider execution and spend remain NO_GO; use the governed canary release gates.",
    );
  if (
    plan.methodology === "controlled" &&
    [
      plan.hypothesis,
      plan.baseline,
      plan.assignment,
      plan.sampleRequirements,
      plan.measurementWindow,
    ].some((v) => !v.trim())
  )
    reasons.push(
      "Controlled experiments require a complete design, baseline, assignment and measurement window.",
    );
  return reasons;
}
const editable: State[] = [
  "proposed",
  "draft",
  "awaiting_review",
  "changes_requested",
  "approved",
  "blocked",
  "ready",
  "scheduled",
];
export function applyCommand(
  previous: ExecutionRecord | null,
  raw: Command,
  actor: Actor,
  id: string,
  requestId: string,
  at: string,
): ExecutionRecord {
  const command = commandSchema.parse(raw);
  requireRule(actor.role !== "viewer", "Your business role is read only.");
  requireRule(Number.isFinite(Date.parse(at)), "A valid server timestamp is required.");
  if (previous) {
    requireRule(
      previous.id === id &&
        previous.tenantId === actor.tenantId &&
        previous.businessId === actor.businessId &&
        previous.mode === actor.mode,
      "Execution scope does not match the current business.",
    );
    requireRule(
      !previous.events.some((e) => e.id === requestId),
      "This operation was already recorded. Reload the record.",
    );
  }
  const record: ExecutionRecord = previous
    ? structuredClone(previous)
    : {
        schemaVersion: 1,
        id,
        tenantId: actor.tenantId,
        businessId: actor.businessId,
        mode: actor.mode,
        workType: command.type === "create" ? command.workType : "operational_verification",
        revision: 0,
        state: "draft",
        versions: [],
        reviews: [],
        attempts: [],
        results: [],
        learnings: [],
        events: [],
        createdAt: at,
        updatedAt: at,
      };
  requireRule(
    previous ? command.type !== "create" : command.type === "create",
    "Record creation and updates are separate operations.",
  );
  let detail: string = command.type;
  let reviewId: string | null = null;
  if (command.type === "create" || command.type === "edit") {
    requireRule(
      !previous || (editable.includes(record.state) && !record.attempts.length),
      "Executed versions cannot be edited. Create linked follow-up work.",
    );
    requireRule(
      command.plan.scope.status === (actor.mode === "demo" ? "synthetic" : "operator_reported"),
      "Reporting scope cannot cross demo and authenticated records.",
    );
    {
      requireRule(
        record.workType !== "experiment" ||
          ["controlled", "exploratory"].includes(command.plan.methodology),
        "Research and operational checks must keep their own work types.",
      );
      requireRule(
        record.workType !== "research_study" ||
          ["qualitative", "exploratory"].includes(command.plan.methodology),
        "Research studies need a qualitative or exploratory method.",
      );
      requireRule(
        record.workType !== "operational_verification" ||
          command.plan.methodology === "operational_check",
        "Operational verification uses completion criteria, not causal uplift.",
      );
    }
    const prior = previous ? currentVersion(previous).plan : null;
    const changedFields = (Object.keys(command.plan) as (keyof Plan)[]).filter(
      (k) => !prior || JSON.stringify(prior[k]) !== JSON.stringify(command.plan[k]),
    );
    requireRule(changedFields.length, "Change at least one field before creating a new version.");
    record.versions.push({
      id: `${id}:v${record.versions.length + 1}`,
      number: record.versions.length + 1,
      author: actor.id,
      createdAt: at,
      changedFields,
      plan: command.plan,
    });
    record.state = "draft";
    detail = `Saved immutable version ${record.versions.length}; changed ${changedFields.join(", ")}.`;
  } else if (command.type === "request_review") {
    const targetId = reviewTarget(record, command.reviewType);
    requireRule(targetId, "Create the result or learning before requesting its review.");
    requireRule(
      command.reviewType === "result"
        ? record.state === "ready_for_result_review"
        : command.reviewType === "learning"
          ? ["completed", "inconclusive", "stopped"].includes(record.state)
          : editable.includes(record.state) && !record.attempts.length,
      "This review is not available in the current state.",
    );
    requireRule(
      !record.reviews.some(
        (r) =>
          r.targetId === targetId &&
          r.type === command.reviewType &&
          ["pending", "approved"].includes(r.decision),
      ),
      "This exact review is already pending or approved.",
    );
    reviewId = `${requestId}:review`;
    record.reviews.push({
      id: reviewId,
      targetId,
      version: currentVersion(record).number,
      type: command.reviewType,
      requestedBy: actor.id,
      requestedAt: at,
      decision: "pending",
      reviewer: null,
      reviewedAt: null,
      notes: "",
      conditions: "",
    });
    if (!["result", "learning"].includes(command.reviewType)) record.state = "awaiting_review";
    detail = `Requested ${command.reviewType} review of ${targetId}.`;
  } else if (command.type === "review") {
    requireRule(
      actor.role === "owner" || actor.role === "admin",
      "An owner or admin must record the review decision.",
    );
    const review = [...record.reviews]
      .reverse()
      .find(
        (r) =>
          r.type === command.reviewType &&
          r.targetId === reviewTarget(record, command.reviewType) &&
          r.version === currentVersion(record).number,
      );
    requireRule(review?.decision === "pending", "Request review of this exact version first.");
    if (
      command.reviewType === "creative" &&
      command.decision === "approved" &&
      currentVersion(record).plan.assets.some((a) => a.creative)
    ) {
      requireRule(
        currentVersion(record)
          .plan.assets.filter((a) => a.creative)
          .every((a) => a.creative?.receipt),
        "Produce and inspect the creative output before approving it.",
      );
      requireRule(
        qualityChecks.every((check) => command.creativeChecks?.includes(check)),
        "Inspect readability, composition, product fidelity, claims, captions, cropping, destination, accessibility and rights before approving.",
      );
    }
    Object.assign(review, {
      decision: command.decision,
      reviewer: actor.id,
      reviewedAt: at,
      notes: command.creativeChecks?.length
        ? `${command.notes}\nCreative checks: ${command.creativeChecks.join(", ")}`
        : command.notes,
      conditions: command.conditions,
    });
    reviewId = review.id;
    if (command.reviewType === "learning") {
      const learning = record.learnings.at(-1)!;
      learning.promotionState =
        command.decision === "approved" ? "reviewed_local_candidate" : command.decision;
      learning.reviewer = actor.id;
    } else if (command.reviewType === "result") {
      const result = record.results.at(-1)!;
      if (command.decision === "approved")
        record.state = [
          "inconclusive",
          "insufficient_data",
          "invalid_experiment",
          "mixed",
        ].includes(result.conclusion)
          ? "inconclusive"
          : result.conclusion === "stopped_before_interpretation"
            ? "stopped"
            : "completed";
    } else {
      record.state =
        command.decision === "rejected"
          ? "blocked"
          : command.decision === "changes_requested"
            ? "changes_requested"
            : planReviews(record).every((type) => hasApproval(record, type))
              ? "approved"
              : "awaiting_review";
      if (!blockers(record).length) record.state = "ready";
    }
    detail = `${command.reviewType}: ${command.decision}. ${command.notes}${command.conditions ? ` Conditions: ${command.conditions}` : ""}`;
  } else if (command.type === "start" || command.type === "schedule") {
    requireRule(
      ["approved", "ready", "scheduled"].includes(record.state),
      "This record is not ready to execute.",
    );
    requireRule(
      !record.attempts.length,
      "An execution attempt already exists. Reconcile it before creating follow-up work.",
    );
    requireRule(!blockers(record).length, blockers(record).join(" "));
    const plan = currentVersion(record).plan;
    if (command.type === "schedule") {
      requireRule(
        Number.isFinite(Date.parse(plan.scheduleStart)) &&
          Date.parse(plan.scheduleStart) > Date.parse(at),
        "Set a future start time in the reviewed plan.",
      );
      record.state = "scheduled";
      detail =
        "Schedule recorded. An operator must start this work; automatic dispatch is not connected.";
    } else {
      requireRule(
        !plan.scheduleStart || Date.parse(at) >= Date.parse(plan.scheduleStart),
        "The approved start time has not arrived.",
      );
      requireRule(
        !plan.scheduleEnd || Date.parse(at) < Date.parse(plan.scheduleEnd),
        "The approved execution window has expired.",
      );
      const simulation = actor.mode === "demo";
      record.attempts.push({
        id: `${requestId}:attempt`,
        version: currentVersion(record).number,
        requestedAt: at,
        confirmedAt: simulation ? null : at,
        confirmation: simulation ? "pending_dispatch" : "operator_reported",
        stop: "not_requested",
        account: plan.account,
        channel: plan.channel,
        reservationMinor: simulation ? (plan.budget.lifetimeMinor ?? 0) : 0,
        simulation,
        note: simulation
          ? "Local simulation; no provider request or real spend."
          : "Operator started guided work; no provider confirmation is implied.",
      });
      record.state = simulation ? "ready" : "running";
      detail = simulation
        ? "Simulation requested; pending dispatch is not provider confirmation."
        : "Guided work started by operator.";
    }
  } else if (command.type === "provider_update") {
    requireRule(
      actor.mode === "demo",
      "Provider confirmations cannot be submitted by an operator. Live provider integration remains blocked.",
    );
    const attempt = record.attempts.at(-1);
    requireRule(attempt?.simulation, "Request a simulation first.");
    const stopping = attempt.stop !== "not_requested";
    const state = stopping ? attempt.stop : attempt.confirmation;
    requireRule(
      !["confirmed_paused", "confirmed_executed"].includes(state),
      "A confirmed action cannot receive a second outcome.",
    );
    requireRule(
      command.outcome !== "acknowledged" || state === "pending_dispatch",
      "Acknowledgement requires pending dispatch; unknown outcomes require reconciliation.",
    );
    if (stopping)
      attempt.stop =
        command.outcome === "confirmed"
          ? "confirmed_paused"
          : command.outcome === "unknown"
            ? "unknown"
            : "provider_acknowledged";
    else
      attempt.confirmation =
        command.outcome === "confirmed"
          ? "confirmed_executed"
          : command.outcome === "unknown"
            ? "unknown"
            : "provider_acknowledged";
    if (command.outcome === "confirmed") {
      if (!stopping) attempt.confirmedAt = at;
      record.state = stopping ? "stopped" : "running";
    } else if (command.outcome === "unknown") record.state = "blocked";
    attempt.note = command.note;
    detail = `Synthetic ${stopping ? "stop" : "action"} outcome: ${command.outcome}. ${command.note}`;
  } else if (command.type === "finish") {
    requireRule(
      record.state === "running" && record.attempts.at(-1)?.stop === "not_requested",
      "Only confirmed or operator-started work without a pending stop can await outcomes.",
    );
    record.state = "awaiting_outcomes";
    detail = "Work finished; outcomes and result review are still required.";
  } else if (command.type === "fail") {
    requireRule(
      record.state === "running" && record.attempts.at(-1)?.stop === "not_requested",
      "Only confirmed or operator-started work can be reported as failed. Reconcile unknown outcomes first.",
    );
    record.state = "failed";
    detail = `Operator reported a work failure; result interpretation remains required. ${command.reason}`;
  } else if (command.type === "stop") {
    const attempt = record.attempts.at(-1);
    requireRule(
      attempt && ["ready", "running", "blocked", "awaiting_outcomes"].includes(record.state),
      "There is no active attempt to stop.",
    );
    requireRule(
      attempt.stop === "not_requested",
      "A stop is already pending or recorded. Reconcile its exact outcome.",
    );
    attempt.stop = actor.mode === "demo" ? "pending_dispatch" : "confirmed_paused";
    if (actor.mode === "authenticated") record.state = "stopped";
    attempt.note = command.reason;
    detail =
      actor.mode === "demo"
        ? `Stop requested; pause remains unconfirmed. ${command.reason}`
        : `Operator stopped guided work; no provider pause claimed. ${command.reason}`;
  } else if (command.type === "cancel") {
    requireRule(
      editable.includes(record.state) && !record.attempts.length,
      "Started work must use the stop workflow.",
    );
    record.state = "cancelled";
    detail = command.reason;
  } else if (command.type === "result") {
    requireRule(
      ["awaiting_outcomes", "stopped", "failed", "ready_for_result_review"].includes(record.state),
      "Finish or confirm stopping before recording outcomes.",
    );
    const attempt = record.attempts.at(-1);
    requireRule(
      attempt &&
        (["confirmed_executed", "operator_reported"].includes(attempt.confirmation) ||
          (attempt.stop === "confirmed_paused" &&
            command.result.conclusion === "stopped_before_interpretation")),
      "Unknown or unconfirmed delivery cannot be interpreted as execution.",
    );
    requireRule(
      ["not_requested", "confirmed_paused"].includes(attempt.stop),
      "Reconcile the pending or unknown stop before interpreting results.",
    );
    requireRule(
      command.result.deliveredVersion === attempt.version,
      "The actual delivered version must match the recorded attempt.",
    );
    requireRule(
      Date.parse(command.result.actualAt) >= Date.parse(attempt.requestedAt) &&
        Date.parse(command.result.actualAt) <= Date.parse(at),
      "Actual execution time must be between the request and this report.",
    );
    requireRule(
      !record.results.some((r) =>
        record.reviews.some((review) => review.targetId === r.id && review.decision === "approved"),
      ),
      "Reviewed results are immutable. Create linked follow-up work.",
    );
    requireRule(
      !["supported", "not_supported"].includes(command.result.conclusion) &&
        command.result.dataQuality !== "reviewed_controlled",
      "Causal verdicts require the authoritative outcome-analysis integration, which is not connected.",
    );
    requireRule(
      actor.mode !== "demo" ||
        command.result.actualSpendMinor === 0 ||
        command.result.actualSpendMinor === null,
      "No-spend simulation cannot record real spend.",
    );
    record.results.push({
      ...command.result,
      id: `${requestId}:result`,
      version: currentVersion(record).number,
      recordedAt: at,
      recordedBy: actor.id,
      attemptId: attempt.id,
      confirmation: attempt.confirmation,
      source: actor.mode === "demo" ? "synthetic" : "operator_reported",
    });
    record.state = "ready_for_result_review";
    detail = `Outcome recorded as ${command.result.conclusion}; result review required.`;
  } else if (command.type === "learning") {
    requireRule(
      ["completed", "inconclusive", "stopped"].includes(record.state) &&
        hasApproval(record, "result"),
      "An approved result review is required before creating a candidate learning.",
    );
    const result = record.results.at(-1)!;
    requireRule(
      !record.learnings.some((l) => l.resultId === result.id),
      "This result already has a candidate learning.",
    );
    const version = currentVersion(record);
    record.learnings.push({
      ...command.learning,
      id: `${requestId}:learning`,
      resultId: result.id,
      recordId: id,
      version: version.number,
      businessId: actor.businessId,
      audience: version.plan.audience,
      channel: version.plan.channel,
      evidenceIds: version.plan.evidence.map((e) => e.id),
      decisionId: version.plan.decisionId,
      date: at,
      evidenceState: "observation_candidate",
      promotionState: "candidate",
      reviewer: null,
    });
    detail =
      "Created a business-specific observation candidate. No validated or global lesson was promoted.";
  }
  record.revision += 1;
  record.updatedAt = at;
  record.events.push({
    id: requestId,
    recordId: id,
    version: currentVersion(record).number,
    at,
    actor: actor.id,
    action: command.type,
    from: previous?.state ?? null,
    to: record.state,
    detail,
    reviewId,
    attemptId: record.attempts.at(-1)?.id ?? null,
    resultId: record.results.at(-1)?.id ?? null,
    learningId: record.learnings.at(-1)?.id ?? null,
    evidenceIds: currentVersion(record).plan.evidence.map((e) => e.id),
    outcome:
      command.type === "provider_update" && command.outcome === "unknown" ? "unknown" : "recorded",
  });
  return record;
}
