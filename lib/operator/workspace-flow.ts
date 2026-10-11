import { currentVersion, type ExecutionRecord } from "@/lib/execution/contracts";
import { blockers, hasApproval, planReviews } from "@/lib/execution/workflow";
import type { JudgmentRun } from "@/lib/ai-judgment/contracts";

export type WorkflowStageId = "goal" | "evidence" | "decision" | "prepare" | "run" | "learn";
export type WorkflowStageStatus = "pending" | "active" | "ready" | "attention" | "recorded";
export type WorkflowStage = {
  id: WorkflowStageId;
  title: string;
  status: WorkflowStageStatus;
  summary: string;
  action: string;
  modules: string;
};
export type WorkspaceFlowInput = {
  run: JudgmentRun | null;
  record: ExecutionRecord | null;
  available: boolean;
  readOnly: boolean;
};

const stageDefinition: ReadonlyArray<Pick<WorkflowStage, "id" | "title" | "modules">> = [
  { id: "goal", title: "Goal", modules: "0" },
  { id: "evidence", title: "Evidence", modules: "1-2" },
  { id: "decision", title: "Decision", modules: "3-6" },
  { id: "prepare", title: "Prepare & approve", modules: "7-10" },
  { id: "run", title: "Run", modules: "11-12" },
  { id: "learn", title: "Results & learning", modules: "13-18" },
];

const terminalJudgmentStatuses = new Set<JudgmentRun["status"]>([
  "budget_reached",
  "cancelled",
  "unavailable",
  "failed",
  "external_outcome_unknown",
  "stale_context",
]);

function judgmentProblem(run: JudgmentRun): string | null {
  switch (run.status) {
    case "cancelled":
      return "This reasoning run was cancelled; no work was approved.";
    case "external_outcome_unknown":
      return "A model request has an unknown external outcome; do not retry blindly.";
    case "stale_context":
      return "The evidence or reviewed work changed; create a new recommendation from current context.";
    case "budget_reached":
      return "The configured reasoning budget ended before this run was approved.";
    case "unavailable":
      return "The approved reasoning account or business permission is unavailable.";
    case "failed":
      return run.stopReason || "The reasoning run failed without an approved recommendation.";
    case "needs_revision":
      return run.stopReason || "The assessment found claims or objections that need revision.";
    default:
      return null;
  }
}

function judgmentAction(run: JudgmentRun): string {
  switch (run.status) {
    case "external_outcome_unknown":
      return "Reconcile the unknown reasoning outcome before starting another run";
    case "stale_context":
      return "Review changed evidence and start a superseding run";
    case "unavailable":
      return "Check the AI account and business reasoning permission";
    case "budget_reached":
      return "Review the reasoning budget before starting another run";
    case "failed":
      return "Review the saved failure before starting another run";
    case "cancelled":
      return "Revise direction and start a new reasoning run";
    default:
      return "Revise direction or resolve the saved run issue";
  }
}

function candidate(run: JudgmentRun | null) {
  const proposal = run?.proposal;
  return proposal?.candidates.find((item) => item.id === proposal.selection.candidateId) ?? null;
}

function latestAttempt(record: ExecutionRecord | null) {
  if (!record) return null;
  const version = currentVersion(record).number;
  return record.attempts.filter((attempt) => attempt.version === version).at(-1) ?? null;
}

function latestResult(record: ExecutionRecord | null) {
  if (!record) return null;
  const version = currentVersion(record).number;
  return record.results.filter((result) => result.version === version).at(-1) ?? null;
}

function latestLearning(record: ExecutionRecord | null) {
  if (!record) return null;
  const version = currentVersion(record).number;
  return record.learnings.filter((learning) => learning.version === version).at(-1) ?? null;
}

function requiredReviews(record: ExecutionRecord): string[] {
  const reviews = [...planReviews(record), "execution"];
  const plan = currentVersion(record).plan;
  if (plan.mediaLane === "paid" || (plan.budget.lifetimeMinor ?? 0) > 0) reviews.push("budget");
  return reviews;
}

function missingReview(record: ExecutionRecord): string | null {
  return (
    requiredReviews(record).find(
      (type) => !hasApproval(record, type as Parameters<typeof hasApproval>[1]),
    ) ?? null
  );
}

function firstBlocker(record: ExecutionRecord): string | null {
  return blockers(record)[0] ?? null;
}

function recordApprovalSummary(record: ExecutionRecord): {
  status: WorkflowStageStatus;
  summary: string;
  action: string;
} {
  const missing = missingReview(record);
  const blocker = firstBlocker(record);
  if (record.state === "cancelled")
    return {
      status: "attention",
      summary: "This work was cancelled before execution.",
      action: "Revise the plan or start a new work item",
    };
  if (blocker && !missing)
    return {
      status: "attention",
      summary: blocker,
      action: "Resolve the first readiness requirement",
    };
  if (missing)
    return {
      status: "ready",
      summary: `Prepared version ${currentVersion(record).number} still needs ${missing.replaceAll("_", " ")} review.`,
      action: "Request or complete the exact-version review",
    };
  return {
    status: "recorded",
    summary: `Prepared version ${currentVersion(record).number} has the required current approvals and readiness checks.`,
    action: "Start or schedule the reviewed work",
  };
}

function stage(input: Omit<WorkflowStage, "id" | "title" | "modules">, id: WorkflowStageId) {
  const definition = stageDefinition.find((item) => item.id === id)!;
  return { ...definition, ...input };
}

/**
 * Resolves only the exact prepared work link from a judgment run.
 * Tenant and business checks prevent a stale or forged ID from selecting another record.
 */
export function linkedWorkflowRecord(
  run: JudgmentRun | null,
  records: ExecutionRecord[],
): ExecutionRecord | null {
  if (!run?.preparedRecordId) return null;
  return (
    records.find(
      (record) =>
        record.id === run.preparedRecordId &&
        record.tenantId === run.tenantId &&
        record.businessId === run.businessId,
    ) ?? null
  );
}

export function workflowStages(input: WorkspaceFlowInput): WorkflowStage[] {
  const { run, record, available, readOnly } = input;
  const selected = candidate(run);
  const noExecutionRequired =
    run?.status === "ready_for_review" &&
    (selected?.workType === "maintain" || selected?.workType === "wait");
  const problem = run ? judgmentProblem(run) : null;
  const result = latestResult(record);
  const learning = latestLearning(record);
  const attempt = latestAttempt(record);
  const recordBlocker = record ? firstBlocker(record) : null;
  const missing = record ? missingReview(record) : null;

  const goal = !run
    ? stage(
        record
          ? {
              status: "recorded",
              summary: `Saved work objective: ${currentVersion(record).plan.objective}`,
              action: readOnly
                ? "Inspect the saved objective and constraints"
                : "Edit the saved objective and constraints",
            }
          : {
              status: !available || readOnly ? "attention" : "active",
              summary: !available
                ? "AI reasoning is unavailable until the business account and consent are configured."
                : readOnly
                  ? "This business is read only."
                  : "Start with the business decision you want to investigate.",
              action: !available
                ? "Check the AI account and business reasoning permission"
                : readOnly
                  ? "Ask an owner or admin to continue"
                  : "Enter a goal and start a reasoning run",
            },
        "goal",
      )
    : stage(
        {
          status: problem && terminalJudgmentStatuses.has(run.status) ? "attention" : "recorded",
          summary:
            problem && terminalJudgmentStatuses.has(run.status)
              ? problem
              : `Goal saved: ${run.question}`,
          action:
            problem && terminalJudgmentStatuses.has(run.status)
              ? judgmentAction(run)
              : run.status === "active"
                ? "Follow the saved reasoning run"
                : "Review the saved goal and recommendation",
        },
        "goal",
      );

  const evidence = !run
    ? stage(
        {
          status: record ? (recordBlocker ? "attention" : "recorded") : "pending",
          summary: record
            ? recordBlocker
              ? recordBlocker
              : "Local evidence and readiness checks pass; linked sources still need operator judgment."
            : "Evidence will be pinned when a goal is investigated.",
          action: record
            ? recordBlocker
              ? "Resolve the first evidence or prerequisite requirement"
              : "Inspect the linked evidence and limitations"
            : "Start with a business goal",
        },
        "evidence",
      )
    : stage(
        {
          status:
            problem && run.status !== "ready_for_review"
              ? "attention"
              : run.status === "active" && run.phase === "research"
                ? "active"
                : "recorded",
          summary:
            problem && run.status !== "ready_for_review"
              ? problem
              : `Evidence snapshot retained with ${run.context.evidence.length} linked item(s); count does not establish evidence quality.`,
          action:
            problem && run.status !== "ready_for_review"
              ? "Resolve the run issue before relying on this evidence"
              : "Inspect source dates, limitations, omissions, and conflicts",
        },
        "evidence",
      );

  const decision = !run
    ? stage(
        {
          status: record ? "recorded" : "pending",
          summary: record
            ? "A saved work plan supplies the current decision."
            : "A recommendation will appear after evidence review.",
          action: record ? "Review the saved plan" : "Run the evidence-bound reasoning workflow",
        },
        "decision",
      )
    : run.status === "active"
      ? stage(
          {
            status: "active",
            summary: `The decision run is in its ${run.phase} phase.`,
            action: "Follow the next saved reasoning step",
          },
          "decision",
        )
      : run.status === "ready_for_review" &&
          run.proposal &&
          !run.preparedRecordId &&
          !run.ledgerExperimentId
        ? stage(
            {
              status: "ready",
              summary:
                "A structured recommendation and candidate are ready for human review; this is not approval.",
              action: "Review the recommendation, alternatives, and uncertainty",
            },
            "decision",
          )
        : run.status === "ready_for_review" && run.proposal
          ? stage(
              {
                status: "recorded",
                summary:
                  "The reviewed recommendation is saved and linked to its preparation path; execution approval is still separate.",
                action: "Continue with preparation or approval",
              },
              "decision",
            )
          : stage(
              {
                status: "attention",
                summary: problem ?? "The recommendation is not ready for review.",
                action: "Revise direction or resolve the saved run issue",
              },
              "decision",
            );

  let prepare: WorkflowStage;
  if (noExecutionRequired) {
    prepare = stage(
      {
        status: "recorded",
        summary: `The recommendation is to ${selected.workType}; no new execution record is required.`,
        action: "Review the condition that should trigger a revisit",
      },
      "prepare",
    );
  } else if (selected?.workType === "experiment" && run?.ledgerExperimentId) {
    prepare = stage(
      {
        status: "ready",
        summary:
          "An authoritative Ledger draft is linked; review it before any execution decision. No ExecutionRecord is claimed.",
        action: "Review the linked Ledger draft",
      },
      "prepare",
    );
  } else if (!run && !record) {
    prepare = stage(
      {
        status: "pending",
        summary: "Preparation follows a reviewed recommendation.",
        action: "Review a recommendation first",
      },
      "prepare",
    );
  } else if (run?.status === "active") {
    prepare = stage(
      {
        status: "pending",
        summary: "Preparation waits for the reasoning run to finish.",
        action: "Follow the active reasoning run",
      },
      "prepare",
    );
  } else if (run && !run.preparedRecordId && !record) {
    prepare = stage(
      {
        status: run.status === "ready_for_review" ? "ready" : "pending",
        summary:
          run.status === "ready_for_review"
            ? "The selected recommendation has not been prepared as work yet."
            : "Preparation waits for a reviewable recommendation.",
        action:
          run.status === "ready_for_review"
            ? "Prepare the selected work for review"
            : "Finish the decision review first",
      },
      "prepare",
    );
  } else if (record) {
    const approval = recordApprovalSummary(record);
    prepare = stage(
      {
        ...approval,
        ...(recordBlocker && missing
          ? {
              status: "attention" as const,
              summary: recordBlocker,
              action: "Resolve the first readiness requirement before approval",
            }
          : {}),
      },
      "prepare",
    );
  } else {
    prepare = stage(
      {
        status: "attention",
        summary: "The prepared work link is unavailable.",
        action: "Reload and reconcile the exact prepared work",
      },
      "prepare",
    );
  }

  let runStage: WorkflowStage;
  if (noExecutionRequired) {
    runStage = stage(
      {
        status: "recorded",
        summary: "No execution run is required for this recommendation.",
        action: "Revisit when its stated condition changes",
      },
      "run",
    );
  } else if (!record) {
    runStage = stage(
      {
        status: "pending",
        summary: "A reviewed execution record is required before work can run.",
        action: "Prepare and approve the exact work",
      },
      "run",
    );
  } else if (!attempt) {
    if (record.state === "cancelled")
      runStage = stage(
        {
          status: "attention",
          summary: "Execution was cancelled before an attempt was created.",
          action: "Revise the plan or start a new work item",
        },
        "run",
      );
    else if (recordBlocker)
      runStage = stage(
        {
          status: "attention",
          summary: recordBlocker,
          action: "Resolve the first readiness requirement",
        },
        "run",
      );
    else
      runStage = stage(
        {
          status: "ready",
          summary: "The exact work version is ready for a guided start or future schedule.",
          action: "Start or schedule the reviewed work",
        },
        "run",
      );
  } else if (attempt.confirmation === "unknown" || attempt.stop === "unknown") {
    runStage = stage(
      {
        status: "attention",
        summary:
          "The exact attempt has an unknown provider or stop outcome; reconcile it before retrying.",
        action: "Reconcile the unknown attempt outcome",
      },
      "run",
    );
  } else if (record.state === "running") {
    runStage = stage(
      {
        status: "active",
        summary: "A guided attempt is recorded as running; no provider delivery is implied.",
        action: "Finish work or request a stop",
      },
      "run",
    );
  } else if (record.state === "awaiting_outcomes") {
    runStage = stage(
      {
        status: "ready",
        summary: "The attempt finished; observed outcomes still need to be recorded.",
        action: "Record observed outcomes",
      },
      "run",
    );
  } else if (record.state === "failed") {
    runStage = stage(
      {
        status: "attention",
        summary: "The operator reported a work failure; delivery and deviations need review.",
        action: "Record the failure outcome for review",
      },
      "run",
    );
  } else if (record.state === "stopped") {
    runStage = stage(
      {
        status: "ready",
        summary:
          attempt.confirmation === "operator_reported"
            ? "An operator stop is recorded; provider pause confirmation is not claimed."
            : "The attempt stop is recorded; outcome interpretation remains separate.",
        action: "Record the stopped outcome",
      },
      "run",
    );
  } else {
    runStage = stage(
      {
        status: "recorded",
        summary: "The guided attempt record is complete.",
        action: "Review its outcome",
      },
      "run",
    );
  }

  let learn: WorkflowStage;
  if (noExecutionRequired) {
    learn = stage(
      {
        status: "recorded",
        summary: "No new result or learning candidate is claimed for this recommendation.",
        action: "Revisit at the stated condition",
      },
      "learn",
    );
  } else if (!record) {
    learn = stage(
      {
        status: "pending",
        summary: "Results and learning follow an exact execution record.",
        action: "Prepare and run reviewed work",
      },
      "learn",
    );
  } else if (!result) {
    learn = stage(
      {
        status: ["awaiting_outcomes", "stopped", "failed"].includes(record.state)
          ? "ready"
          : "pending",
        summary: ["awaiting_outcomes", "stopped", "failed"].includes(record.state)
          ? "No result is recorded for the current version yet."
          : "Results wait for the current version to finish.",
        action: ["awaiting_outcomes", "stopped", "failed"].includes(record.state)
          ? "Record the observed outcome"
          : "Finish the current work first",
      },
      "learn",
    );
  } else {
    const resultReview = hasApproval(record, "result");
    if (!resultReview) {
      learn = stage(
        {
          status: "ready",
          summary: "The current version has an outcome, but result review is not approved.",
          action: "Request or complete result review",
        },
        "learn",
      );
    } else if (!learning) {
      learn = stage(
        {
          status: "ready",
          summary: "The reviewed result can produce a business-specific learning candidate.",
          action: "Create a learning candidate",
        },
        "learn",
      );
    } else if (!hasApproval(record, "learning")) {
      learn = stage(
        {
          status: "ready",
          summary: "A learning candidate is saved and awaits separate learning review.",
          action: "Request or complete learning review",
        },
        "learn",
      );
    } else {
      learn = stage(
        {
          status: "recorded",
          summary: "The current version's result and learning review are recorded.",
          action: "Use the reviewed local learning within its limits",
        },
        "learn",
      );
    }
  }

  return [goal, evidence, decision, prepare, runStage, learn];
}

export function currentWorkflowStage(input: WorkspaceFlowInput): WorkflowStageId {
  const stages = workflowStages(input);
  const { run, record } = input;
  const attempt = latestAttempt(record);
  const result = latestResult(record);

  if (!run && !record) return "goal";
  if (record && result) return "learn";
  if (record && attempt) {
    if (attempt.confirmation === "unknown" || attempt.stop === "unknown") return "run";
    if (record.state === "running") return "run";
    if (["awaiting_outcomes", "stopped", "failed"].includes(record.state)) return "learn";
  }
  if (run?.status === "active") return run.phase === "research" ? "evidence" : "decision";
  if (run?.ledgerExperimentId) return "prepare";
  if (run?.preparedRecordId && !record) return "prepare";
  if (run?.status === "ready_for_review" && !run.preparedRecordId) return "decision";
  if (run?.status === "needs_revision") return "decision";
  if (record) {
    const approval = stages.find((item) => item.id === "prepare")!;
    if (approval.status === "attention" || approval.status === "ready") return "prepare";
    return "run";
  }
  if (run && terminalJudgmentStatuses.has(run.status)) return "decision";
  return "goal";
}
