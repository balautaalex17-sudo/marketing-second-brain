import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { newRun } from "@/lib/ai-judgment/runner";
import type { JudgmentRun } from "@/lib/ai-judgment/contracts";
import { context, now, policy, proposal, route, runId } from "@/tests/ai-judgment/fixtures";
import { currentVersion, type ExecutionRecord } from "@/lib/execution/contracts";
import { applyCommand } from "@/lib/execution/workflow";
import { demoActor, demoRecords } from "@/lib/execution/demo";
import {
  currentWorkflowStage,
  linkedWorkflowRecord,
  workflowStages,
  type WorkspaceFlowInput,
} from "@/lib/operator/workspace-flow";

const business = "fieldwork";
const tenant = "demo";

function judgment(overrides: Partial<JudgmentRun> = {}): JudgmentRun {
  const base = context();
  const run = newRun({
    id: runId,
    operationId: runId,
    actorId: "10000000-0000-4000-8000-000000000004",
    question: "Which growth decision should we investigate next?",
    context: { ...base, tenantId: tenant, businessId: business },
    policy,
    now,
    routes: [route],
  });
  return {
    ...run,
    proposal: proposal(),
    status: "ready_for_review",
    phase: "complete",
    tenantId: tenant,
    businessId: business,
    context: { ...run.context, tenantId: tenant, businessId: business },
    ...overrides,
  };
}

function input(overrides: Partial<WorkspaceFlowInput> = {}): WorkspaceFlowInput {
  return {
    run: null,
    record: null,
    available: true,
    readOnly: false,
    ...overrides,
  };
}

function approvedRecord() {
  let record = demoRecords()[0];
  const at = "2026-09-20T12:00:00.000Z";
  record = applyCommand(
    record,
    {
      type: "edit",
      plan: {
        ...currentVersion(record).plan,
        prerequisitesResolved: true,
        evidenceState: "current",
        measurementHealth: "fit_for_completion_check",
      },
    },
    demoActor,
    record.id,
    "flow:edit",
    at,
  );
  for (const reviewType of ["study", "execution"] as const) {
    record = applyCommand(
      record,
      { type: "request_review", reviewType },
      demoActor,
      record.id,
      `flow:request:${reviewType}`,
      at,
    );
    record = applyCommand(
      record,
      {
        type: "review",
        reviewType,
        decision: "approved",
        notes: "Exact version reviewed",
        conditions: "",
      },
      demoActor,
      record.id,
      `flow:review:${reviewType}`,
      at,
    );
  }
  return record;
}

describe("workspace flow projection", () => {
  it("links only the exact prepared record in the same tenant and business", () => {
    const record = demoRecords()[0];
    const run = judgment({ preparedRecordId: record.id });
    expect(linkedWorkflowRecord(run, [record])).toBe(record);
    expect(linkedWorkflowRecord(run, [{ ...record, tenantId: "another-tenant" }])).toBeNull();
    expect(linkedWorkflowRecord(null, [record])).toBeNull();
  });

  it("does not treat a ready-for-review recommendation as human approval", () => {
    const stages = workflowStages(input({ run: judgment() }));
    expect(stages.map((stage) => stage.modules)).toEqual([
      "0",
      "1-2",
      "3-6",
      "7-10",
      "11-12",
      "13-18",
    ]);
    expect(stages[2].status).toBe("ready");
    expect(stages[3].status).toBe("ready");
    expect(stages[2].summary).toContain("not approval");
    expect(currentWorkflowStage(input({ run: judgment() }))).toBe("decision");
  });

  it("treats a record-only cycle as saved work instead of an empty goal", () => {
    const record = demoRecords()[0];
    const stages = workflowStages(input({ record, readOnly: true }));
    expect(stages[0].status).toBe("recorded");
    expect(stages[0].summary).toContain(currentVersion(record).plan.objective);
    expect(stages[0].action).toContain("Inspect");
  });

  it("requires reconciliation before retrying an unknown reasoning outcome", () => {
    const stages = workflowStages(
      input({
        run: judgment({
          status: "external_outcome_unknown",
          stopReason: "Provider request outcome is unknown.",
        }),
      }),
    );
    expect(stages[0].status).toBe("attention");
    expect(stages[0].action).toContain("Reconcile");
    expect(stages[0].action).not.toContain("start a new reasoning run");
  });

  it("chooses the active artifact instead of the first non-recorded stage", () => {
    expect(
      currentWorkflowStage(input({ run: judgment({ status: "active", phase: "diagnose" }) })),
    ).toBe("decision");
    expect(
      currentWorkflowStage(input({ run: judgment({ status: "active", phase: "research" }) })),
    ).toBe("evidence");

    const prepared = approvedRecord();
    const preparedRun = judgment({ preparedRecordId: prepared.id });
    expect(currentWorkflowStage(input({ run: preparedRun, record: prepared }))).toBe("run");
    expect(currentWorkflowStage(input({ run: preparedRun, record: null }))).toBe("prepare");
    expect(
      currentWorkflowStage(
        input({ run: judgment({ preparedRecordId: prepared.id }), record: demoRecords()[0] }),
      ),
    ).toBe("prepare");
  });

  it("moves running work to Run and pending outcomes/results to Results & learning", () => {
    const base = approvedRecord();
    const running: ExecutionRecord = {
      ...base,
      state: "running",
      attempts: [
        {
          id: "flow:running",
          version: currentVersion(base).number,
          requestedAt: now,
          confirmedAt: now,
          confirmation: "operator_reported",
          stop: "not_requested",
          account: "Manual",
          channel: "Website",
          reservationMinor: 0,
          simulation: false,
          note: "Operator started guided work",
        },
      ],
    };
    expect(currentWorkflowStage(input({ record: running }))).toBe("run");
    expect(
      currentWorkflowStage(input({ record: { ...running, state: "awaiting_outcomes" } })),
    ).toBe("learn");
  });

  it("does not treat a provisional maintain recommendation as completed work", () => {
    const activeMaintain = judgment({
      status: "active",
      phase: "diagnose",
      proposal: {
        ...proposal(),
        candidates: proposal().candidates.map((candidate, index) =>
          index === 0 ? { ...candidate, workType: "maintain" as const } : candidate,
        ),
      },
    });
    const stages = workflowStages(input({ run: activeMaintain }));
    expect(stages[3].status).not.toBe("recorded");
    expect(stages[4].status).not.toBe("recorded");
    expect(stages[5].status).not.toBe("recorded");
    expect(currentWorkflowStage(input({ run: activeMaintain }))).toBe("decision");

    expect(currentWorkflowStage(input({ run: judgment({ status: "needs_revision" }) }))).toBe(
      "decision",
    );
  });

  it("recognizes exact current-version approvals and makes stale approvals actionable", () => {
    const approved = approvedRecord();
    const prepared = workflowStages(input({ record: approved }))[3];
    expect(prepared.status).toBe("recorded");

    const stale = applyCommand(
      approved,
      { type: "edit", plan: { ...currentVersion(approved).plan, title: "Changed after approval" } },
      demoActor,
      approved.id,
      "flow:stale-edit",
      "2026-09-20T12:01:00.000Z",
    );
    const staleStage = workflowStages(input({ record: stale }))[3];
    expect(staleStage.status).toBe("attention");
    expect(staleStage.summary).toContain("review");
  });

  it("distinguishes blocked, cancelled, and unknown execution states", () => {
    const blocked = workflowStages(input({ record: demoRecords()[0] }));
    expect(blocked[3].status).toBe("attention");
    expect(blocked[4].status).toBe("attention");

    const cancelled = { ...demoRecords()[0], state: "cancelled" as const };
    expect(workflowStages(input({ record: cancelled }))[4].summary).toContain("cancelled");

    const unknown: ExecutionRecord = {
      ...approvedRecord(),
      state: "blocked",
      attempts: [
        {
          id: "flow:unknown",
          version: currentVersion(approvedRecord()).number,
          requestedAt: now,
          confirmedAt: null,
          confirmation: "unknown",
          stop: "not_requested",
          account: "Synthetic",
          channel: "Website",
          reservationMinor: 0,
          simulation: true,
          note: "Synthetic timeout",
        },
      ],
    };
    const unknownStage = workflowStages(input({ record: unknown }))[4];
    expect(unknownStage.status).toBe("attention");
    expect(unknownStage.summary).toContain("unknown");
  });

  it("does not claim provider pause for an operator-reported stop", () => {
    const base = approvedRecord();
    const stopped: ExecutionRecord = {
      ...base,
      state: "stopped",
      attempts: [
        {
          id: "flow:operator-stop",
          version: currentVersion(base).number,
          requestedAt: now,
          confirmedAt: now,
          confirmation: "operator_reported",
          stop: "confirmed_paused",
          account: "Manual",
          channel: "Website",
          reservationMinor: 0,
          simulation: false,
          note: "Operator recorded stop",
        },
      ],
    };
    expect(workflowStages(input({ record: stopped }))[4].summary).toContain(
      "provider pause confirmation is not claimed",
    );
  });

  it("keeps maintain, wait, and Ledger recommendations honest", () => {
    const maintain = judgment({
      proposal: {
        ...proposal(),
        candidates: proposal().candidates.map((candidate, index) =>
          index === 0 ? { ...candidate, workType: "maintain" as const } : candidate,
        ),
      },
    });
    const maintainStages = workflowStages(input({ run: maintain }));
    expect(maintainStages[3].status).toBe("recorded");
    expect(maintainStages[4].summary).toContain("No execution run");

    const ledger = judgment({
      ledgerExperimentId: "10000000-0000-4000-8000-000000000099",
      proposal: {
        ...proposal(),
        candidates: proposal().candidates.map((candidate, index) =>
          index === 0 ? { ...candidate, workType: "experiment" as const } : candidate,
        ),
      },
    });
    const ledgerStages = workflowStages(input({ run: ledger }));
    expect(ledgerStages[3].status).toBe("ready");
    expect(ledgerStages[3].summary).toContain("No ExecutionRecord is claimed");
  });
});
