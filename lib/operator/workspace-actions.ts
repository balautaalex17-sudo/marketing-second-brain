import type { JudgmentWorkspaceView } from "@/lib/ai-judgment/server";
import type { ExecutionRecord } from "@/lib/execution/contracts";
import { buildBriefRecords, type BriefRecord } from "./brief-explorer";
import type { KnowledgeHubModel } from "./knowledge-hub";

export const workspaceActionGroups = [
  "missing",
  "review",
  "setup",
  "failed",
  "uncertain",
  "running",
] as const;

export type WorkspaceActionGroup = (typeof workspaceActionGroups)[number];
export type WorkspaceActionState =
  | "Missing input"
  | "Missing direction"
  | "Needs review"
  | "Assumption to check"
  | "Setup needed"
  | "Failed"
  | "Outcome uncertain"
  | "In progress";

export type WorkspaceAction = {
  id: string;
  title: string;
  state: WorkspaceActionState;
  group: WorkspaceActionGroup;
  consequence: string;
  action: string;
  href: string;
  reload?: boolean;
};

export type WorkspaceActionsInput = {
  businessId: string;
  hub: KnowledgeHubModel | null;
  judgment: JudgmentWorkspaceView | null;
  records: readonly ExecutionRecord[];
  executionError: string | null;
};

const withState = (
  state: WorkspaceActionState,
  input: Omit<WorkspaceAction, "state">,
): WorkspaceAction => ({ ...input, state });

function workspaceBase(businessId: string) {
  return `/app/businesses/${businessId}`;
}

function recordHref(businessId: string, recordId: string) {
  return `${workspaceBase(businessId)}/memory?area=business&tab=questions&record=${encodeURIComponent(recordId)}`;
}

function planHref(businessId: string, runId: string) {
  return `${workspaceBase(businessId)}/execution?area=plan&view=flow&run=${encodeURIComponent(runId)}&stage=decision`;
}

function reviewHref(businessId: string, recordId: string) {
  return `${workspaceBase(businessId)}/execution?area=create&view=flow&record=${encodeURIComponent(recordId)}&stage=prepare&section=review`;
}

function resultHref(businessId: string, recordId: string) {
  return `${workspaceBase(businessId)}/execution?area=results&view=flow&record=${encodeURIComponent(recordId)}&stage=learn`;
}

function runHref(businessId: string, recordId: string) {
  return `${workspaceBase(businessId)}/execution?area=create&view=flow&record=${encodeURIComponent(recordId)}&stage=run`;
}

function manageHref(businessId: string) {
  return `${workspaceBase(businessId)}/memory?view=manage`;
}

function currentVersion(record: ExecutionRecord) {
  const version = record.versions.at(-1);
  return version && Number.isInteger(version.number) ? version : null;
}

function latestForVersion<T extends { version: number }>(values: readonly T[], version: number) {
  return values.filter((value) => value.version === version).at(-1) ?? null;
}

function workTitle(record: ExecutionRecord, suffix: string) {
  const version = currentVersion(record);
  return `${version?.plan?.title?.trim() || "Saved work"} · v${version?.number ?? "?"}: ${suffix}`;
}

function briefAction(businessId: string, record: BriefRecord): WorkspaceAction | null {
  if (record.kind === "DIRECTIVE") return null;

  const href = recordHref(businessId, record.id);
  if (record.kind === "UNKNOWN") {
    return withState("Missing input", {
      id: `business-record:${record.id}:unknown`,
      title: record.title,
      group: "missing",
      consequence: "The next decision remains uncertain until this information is known.",
      action: "Inspect open question",
      href,
    });
  }
  if (record.conflict) {
    return withState("Needs review", {
      id: `business-record:${record.id}:conflict`,
      title: record.title,
      group: "review",
      consequence: "Conflicting business records can change the next decision.",
      action: "Review the conflicting evidence",
      href,
    });
  }
  if (record.needsReview || record.ready) {
    return withState("Needs review", {
      id: `business-record:${record.id}:review`,
      title: record.title,
      group: "review",
      consequence: "This record is waiting for an explicit business review.",
      action: "Review this business record",
      href,
    });
  }
  if (record.kind === "HYPOTHESIS" || record.kind === "EXTRACTION_CANDIDATE") {
    return withState("Assumption to check", {
      id: `business-record:${record.id}:hypothesis`,
      title: record.title,
      group: "review",
      consequence: "This assumption has not been established as a business fact.",
      action: "Inspect the assumption and its evidence",
      href,
    });
  }
  return null;
}

function actionableRuns(judgment: JudgmentWorkspaceView, businessId: string, tenantId?: string) {
  const scoped = judgment.runs.filter(
    (run) => run.businessId === businessId && (!tenantId || run.tenantId === tenantId),
  );
  const superseded = new Set(
    scoped.map((run) => run.supersedesRunId).filter((id): id is string => Boolean(id)),
  );
  return scoped.filter(
    (run) => !superseded.has(run.id) || run.status === "external_outcome_unknown",
  );
}

function judgmentAction(
  businessId: string,
  run: JudgmentWorkspaceView["runs"][number],
): WorkspaceAction | null {
  const href = planHref(businessId, run.id);
  if (run.status === "active") {
    return withState("In progress", {
      id: `judgment-run:${run.id}:running`,
      title: `${run.question} · Reasoning run in progress`,
      group: "running",
      consequence: "Wait for this saved reasoning run before starting another one.",
      action: run.nextStep.action,
      href,
    });
  }
  if (
    (run.status === "ready_for_review" || run.status === "needs_revision") &&
    !run.preparedRecordId &&
    !run.ledgerExperimentId
  ) {
    return withState("Needs review", {
      id: `judgment-run:${run.id}:review`,
      title: run.question,
      group: "review",
      consequence: "The recommendation needs your review before work can be prepared.",
      action: "Review recommendation",
      href,
    });
  }
  if (run.status === "external_outcome_unknown") {
    return withState("Outcome uncertain", {
      id: `judgment-run:${run.id}:uncertain`,
      title: run.question,
      group: "uncertain",
      consequence: "The reasoning outcome is not safe to treat as settled.",
      action: "Reconcile the saved outcome",
      href,
    });
  }
  if (run.status === "stale_context") {
    return withState("Needs review", {
      id: `judgment-run:${run.id}:stale`,
      title: run.question,
      group: "review",
      consequence: run.stopReason || "The saved context changed before this run was completed.",
      action: "Review the changed evidence",
      href,
    });
  }
  if (run.status === "failed") {
    return withState("Failed", {
      id: `judgment-run:${run.id}:failed`,
      title: run.question,
      group: "failed",
      consequence:
        run.stopReason || "No approved recommendation was saved from this reasoning run.",
      action: "Review the saved failure",
      href,
    });
  }
  if (run.status === "unavailable" || run.status === "budget_reached") {
    return withState("Setup needed", {
      id: `judgment-run:${run.id}:setup`,
      title: run.question,
      group: "setup",
      consequence:
        run.stopReason || "The reasoning run could not be completed with the available setup.",
      action: "Check reasoning setup",
      href,
    });
  }
  if (run.status === "cancelled") {
    return withState("Missing direction", {
      id: `judgment-run:${run.id}:cancelled`,
      title: run.question,
      group: "missing",
      consequence:
        run.stopReason || "This reasoning run was cancelled before a recommendation was saved.",
      action: "Set direction and start again",
      href,
    });
  }
  return null;
}

function executionAction(businessId: string, record: ExecutionRecord): WorkspaceAction | null {
  const version = currentVersion(record);
  if (!version) return null;
  const attempt = latestForVersion(record.attempts, version.number);
  const result = latestForVersion(record.results, version.number);
  const pendingReviews = record.reviews.filter(
    (review) => review.version === version.number && review.decision === "pending",
  );
  const pendingResultReview = pendingReviews.some(
    (review) => review.type === "result" || review.type === "learning",
  );

  if (attempt && (attempt.confirmation === "unknown" || attempt.stop === "unknown")) {
    return withState("Outcome uncertain", {
      id: `execution-record:${record.id}:uncertain`,
      title: workTitle(record, "Reconcile the unknown execution outcome"),
      group: "uncertain",
      consequence: "Do not retry this work until its provider outcome is reconciled.",
      action: "Reconcile the saved execution outcome",
      href: runHref(businessId, record.id),
    });
  }
  if (record.state === "running") {
    return withState("In progress", {
      id: `execution-record:${record.id}:running`,
      title: workTitle(record, "Execution in progress"),
      group: "running",
      consequence: "Wait for this execution before starting another one.",
      action: "Open the active execution",
      href: runHref(businessId, record.id),
    });
  }
  if (record.state === "failed") {
    const failure = record.events
      .filter((event) => event.version === version.number && event.to === "failed")
      .at(-1);
    return withState("Failed", {
      id: `execution-record:${record.id}:failed`,
      title: workTitle(record, "Review failed execution"),
      group: "failed",
      consequence: failure?.detail || "The saved execution failed and needs an outcome review.",
      action: "Review failure",
      href: resultHref(businessId, record.id),
    });
  }
  if (result && result.confirmation === "unknown") {
    return withState("Outcome uncertain", {
      id: `execution-record:${record.id}:result-unknown`,
      title: workTitle(record, "Reconcile the unknown result"),
      group: "uncertain",
      consequence: "The recorded result does not establish what happened.",
      action: "Review and reconcile the result",
      href: resultHref(businessId, record.id),
    });
  }
  if (result && pendingResultReview) {
    return withState("Needs review", {
      id: `execution-record:${record.id}:result-review`,
      title: workTitle(record, "Review execution result"),
      group: "review",
      consequence: "The result is saved but has not completed its review.",
      action: "Review the result and learning",
      href: resultHref(businessId, record.id),
    });
  }
  if (pendingReviews.length > 0) {
    return withState("Needs review", {
      id: `execution-record:${record.id}:review`,
      title: workTitle(record, "Review saved work"),
      group: "review",
      consequence: "This saved work is waiting for an explicit review.",
      action: "Review the saved work",
      href: reviewHref(businessId, record.id),
    });
  }
  if (
    !result &&
    ["awaiting_outcomes", "ready_for_result_review", "stopped"].includes(record.state)
  ) {
    return withState("Missing input", {
      id: `execution-record:${record.id}:result`,
      title: workTitle(record, "Record the execution result"),
      group: "missing",
      consequence: "There is no current-version result to learn from yet.",
      action: "Record the observed outcome",
      href: resultHref(businessId, record.id),
    });
  }
  return null;
}

/**
 * Projects already persisted workspace state into a small, deterministic action list.
 * This function does not fetch, infer, mutate, or treat unavailable reads as success.
 */
export function workspaceActions({
  businessId,
  hub,
  judgment,
  records,
  executionError,
}: WorkspaceActionsInput): WorkspaceAction[] {
  const actions: WorkspaceAction[] = [];
  const push = (action: WorkspaceAction | null) => {
    if (action && !actions.some((existing) => existing.id === action.id)) actions.push(action);
  };

  if (executionError) {
    push(
      withState("Setup needed", {
        id: "execution:unavailable",
        title: "Execution data unavailable",
        group: "setup",
        consequence: executionError,
        action: "Reload workspace",
        href: `${workspaceBase(businessId)}/execution`,
        reload: true,
      }),
    );
  } else {
    for (const record of records.filter((item) => item.businessId === businessId)) {
      push(executionAction(businessId, record));
    }
  }

  if (!hub) {
    push(
      withState("Setup needed", {
        id: "business:unavailable",
        title: "Business knowledge unavailable",
        group: "setup",
        consequence: "Business records cannot be projected until the read succeeds.",
        action: "Review business knowledge",
        href: manageHref(businessId),
      }),
    );
    if (judgment) {
      for (const run of actionableRuns(judgment, businessId)) {
        push(judgmentAction(businessId, run));
      }
    }
    return actions;
  }
  const hubBusinessId = (hub.brief.business as { id?: unknown } | null)?.id;
  const hubTenantId = (hub.brief.business as { tenantId?: unknown } | null)?.tenantId;
  const hubScopeMatches = typeof hubBusinessId !== "string" || hubBusinessId === businessId;
  const businessUnavailable = Boolean(hub.brief.unavailableReason) || !hubScopeMatches;
  if (businessUnavailable) {
    push(
      withState("Setup needed", {
        id: "business:unavailable",
        title: "Business knowledge unavailable",
        group: "setup",
        consequence:
          hub.brief.unavailableReason ||
          "Business records are outside the requested workspace scope.",
        action: "Review business knowledge",
        href: manageHref(businessId),
      }),
    );
  }

  const brief = businessUnavailable ? [] : buildBriefRecords(hub.brief);
  const hasBusinessData = brief.length > 0 || hub.brief.cabinetRecords.length > 0;
  if (!businessUnavailable && !hasBusinessData) {
    push(
      withState("Missing input", {
        id: "business:missing-customer",
        title: "Add your customer",
        group: "missing",
        consequence: "A saved customer context is needed to choose a useful next action.",
        action: "Add customer information",
        href: manageHref(businessId),
      }),
    );
    push(
      withState("Missing input", {
        id: "business:missing-offer",
        title: "Add your offer",
        group: "missing",
        consequence:
          "A saved offer is needed to connect growth work to something customers can buy.",
        action: "Add an offer",
        href: manageHref(businessId),
      }),
    );
  } else if (!businessUnavailable) {
    for (const record of brief) push(briefAction(businessId, record));
  }

  if (judgment && !judgment.available) {
    push(
      withState("Setup needed", {
        id: "judgment:setup",
        title: "Set up growth reasoning",
        group: "setup",
        consequence: judgment.message,
        action: "Open reasoning setup",
        href: `${workspaceBase(businessId)}/execution?area=plan&view=flow&stage=goal`,
      }),
    );
  }

  if (judgment) {
    const runs = actionableRuns(
      judgment,
      businessId,
      typeof hubTenantId === "string" ? hubTenantId : undefined,
    );
    for (const run of runs) push(judgmentAction(businessId, run));
    if (
      judgment.available &&
      !runs.length &&
      !brief.some((record) => record.kind === "DIRECTIVE")
    ) {
      push(
        withState("Missing direction", {
          id: "plan:missing-direction",
          title: "Set a growth goal",
          group: "missing",
          consequence: "Without a saved direction, the next growth plan has no stated goal.",
          action: "Set a growth goal",
          href: `${workspaceBase(businessId)}/execution?area=plan&view=flow&stage=goal&new=1`,
        }),
      );
    }
  }

  return actions;
}
