import { describe, expect, it } from "vitest";
import type { JudgmentWorkspaceView } from "@/lib/ai-judgment/server";
import type { ExecutionRecord } from "@/lib/execution/contracts";
import type { BusinessBriefView } from "@/lib/operator/business-service";
import type { KnowledgeHubModel } from "@/lib/operator/knowledge-hub";
import type { ProductConfirmationRecord } from "@/lib/product-brain/confirmation-queue";
import { workspaceActions } from "@/lib/operator/workspace-actions";

const businessId = "business-a";

function hub(
  records: readonly ProductConfirmationRecord[] = [],
  cabinetRecords: BusinessBriefView["cabinetRecords"] = [],
  tenantId?: string,
) {
  const product = records.length
    ? {
        records,
        whatIKnow: [],
        whatIInferred: records,
        whatIStillNeed: records,
        reviewQueue: [],
        factConfirmationQueue: [],
      }
    : null;
  return {
    brief: {
      business: { id: businessId, ...(tenantId ? { tenantId } : {}) },
      role: "owner",
      product,
      evidence: [],
      cabinetRecords,
    },
    agents: [],
    runs: [],
    runMessage: "",
    lessons: [],
  } as unknown as KnowledgeHubModel;
}

function judgment(overrides: Partial<JudgmentWorkspaceView> = {}) {
  return {
    runs: [],
    available: true,
    readOnly: false,
    message: "Reasoning is ready.",
    ...overrides,
  } as JudgmentWorkspaceView;
}

function executionRecord(overrides: Partial<ExecutionRecord> = {}) {
  return {
    schemaVersion: 1,
    id: "execution-a",
    tenantId: "tenant-a",
    businessId,
    mode: "authenticated",
    workType: "experiment",
    revision: 1,
    state: "draft",
    versions: [{ number: 1 }],
    reviews: [],
    attempts: [],
    results: [],
    learnings: [],
    events: [],
    createdAt: "2026-09-20T00:00:00.000Z",
    updatedAt: "2026-09-20T00:00:00.000Z",
    ...overrides,
  } as unknown as ExecutionRecord;
}

describe("workspace action projection", () => {
  it("shows empty-business setup and direction gaps without inventing customer facts", () => {
    const actions = workspaceActions({
      businessId,
      hub: hub(),
      judgment: judgment(),
      records: [],
      executionError: null,
    });

    expect(actions.map(({ id, group }) => [id, group])).toEqual([
      ["business:missing-customer", "missing"],
      ["business:missing-offer", "missing"],
      ["plan:missing-direction", "missing"],
    ]);
    expect(actions[0]?.href).toBe(`/app/businesses/${businessId}/memory?view=manage`);
    expect(actions.some((action) => /unknown customer/i.test(action.title))).toBe(false);
  });

  it("keeps an unknown business outcome uncertain instead of calling it failed", () => {
    const actions = workspaceActions({
      businessId,
      hub: hub([
        {
          id: "customer-unknown",
          title: "CUSTOMER: Primary customer",
          kind: "UNKNOWN",
          value: null,
          reviewStatus: "APPROVED",
        },
      ]),
      judgment: judgment({ runs: [{ businessId } as never] }),
      records: [
        executionRecord({
          id: "execution-unknown",
          state: "awaiting_outcomes",
          attempts: [{ version: 1, confirmation: "unknown", stop: "not_requested" }] as never,
        }),
      ],
      executionError: null,
    });

    const outcome = actions.find((action) => action.id.includes("execution-unknown"));
    expect(outcome?.group).toBe("uncertain");
    expect(outcome?.state).toBe("Outcome uncertain");
    expect(outcome?.group).not.toBe("failed");
  });

  it("uses current-version execution state and separates running work from action-needed work", () => {
    const actions = workspaceActions({
      businessId,
      hub: hub([
        {
          id: "offer-hypothesis",
          title: "OFFER: Positioning",
          kind: "HYPOTHESIS",
          value: "A draft positioning claim",
          reviewStatus: "APPROVED",
        },
      ]),
      judgment: judgment({
        runs: [{ businessId, createdAt: "2026-09-20T00:00:00.000Z" } as never],
      }),
      records: [
        executionRecord({
          id: "execution-running",
          state: "running",
          versions: [{ number: 1 }, { number: 2 }] as never,
          attempts: [
            { version: 1, confirmation: "unknown", stop: "unknown" },
            { version: 2, confirmation: "operator_reported", stop: "not_requested" },
          ] as never,
        }),
      ],
      executionError: null,
    });

    const running = actions.find(
      (action) => action.id === "execution-record:execution-running:running",
    );
    expect(running?.state).toBe("In progress");
    expect(running?.group).toBe("running");
    expect(actions.some((action) => action.id.includes(":uncertain"))).toBe(false);
    expect(actions.some((action) => action.id.includes("offer-hypothesis"))).toBe(true);
  });

  it("fails closed for unavailable reasoning and preserves the actual message", () => {
    const message = "AI reasoning storage is unavailable. Apply and verify its migration.";
    const actions = workspaceActions({
      businessId,
      hub: hub([
        {
          id: "fact",
          title: "An approved fact",
          kind: "FACT",
          value: "Known",
          reviewStatus: "APPROVED",
        },
      ]),
      judgment: judgment({ available: false, message }),
      records: [],
      executionError: null,
    });

    expect(actions.find((action) => action.id === "judgment:setup")).toMatchObject({
      group: "setup",
      action: "Open reasoning setup",
      consequence: message,
    });
    expect(actions.some((action) => action.id === "plan:missing-direction")).toBe(false);
  });

  it("scopes execution actions to the requested business", () => {
    const actions = workspaceActions({
      businessId,
      hub: hub([
        {
          id: "fact",
          title: "An approved fact",
          kind: "FACT",
          value: "Known",
          reviewStatus: "APPROVED",
        },
      ]),
      judgment: judgment(),
      records: [
        executionRecord({ businessId: "another-business", state: "failed" }),
        executionRecord({ id: "mine", state: "failed" }),
      ],
      executionError: null,
    });

    expect(actions.some((action) => action.id.includes("execution-record:execution-a"))).toBe(
      false,
    );
    expect(actions.map((action) => action.id)).toContain("execution-record:mine:failed");
  });

  it("keeps saved judgment failures visible when reasoning setup is unavailable", () => {
    const failedRun = {
      businessId,
      tenantId: "tenant-a",
      id: "run-failed",
      status: "failed",
      stopReason: "Provider rejected the request.",
      nextStep: { action: "Review the failure", owner: "operator", resolvesWhen: "Reviewed" },
    } as never;
    const actions = workspaceActions({
      businessId,
      hub: hub(),
      judgment: judgment({
        available: false,
        message: "Reasoning storage is unavailable.",
        runs: [failedRun],
      }),
      records: [],
      executionError: null,
    });

    expect(actions.map((action) => action.id)).toEqual([
      "business:missing-customer",
      "business:missing-offer",
      "judgment:setup",
      "judgment-run:run-failed:failed",
    ]);
  });

  it("puts unavailable read details in consequence and uses real goal controls", () => {
    const execution = workspaceActions({
      businessId,
      hub: hub([
        {
          id: "fact",
          title: "Approved fact",
          kind: "FACT",
          value: "Known",
          reviewStatus: "APPROVED",
        },
      ]),
      judgment: judgment(),
      records: [],
      executionError: "Execution storage is unavailable.",
    });
    expect(execution[0]).toMatchObject({
      action: "Reload workspace",
      reload: true,
      consequence: "Execution storage is unavailable.",
    });

    const goal = workspaceActions({
      businessId,
      hub: hub([
        {
          id: "fact",
          title: "Approved fact",
          kind: "FACT",
          value: "Known",
          reviewStatus: "APPROVED",
        },
      ]),
      judgment: judgment(),
      records: [],
      executionError: null,
    }).find((action) => action.id === "plan:missing-direction");
    expect(goal?.href).toBe(
      `/app/businesses/${businessId}/execution?area=plan&view=flow&stage=goal&new=1`,
    );
  });

  it("scopes judgment runs to the hub tenant when the business provides one", () => {
    const run = (id: string, tenantId: string) =>
      ({
        id,
        businessId,
        tenantId,
        status: "active",
        question: `Question ${id}`,
        supersedesRunId: null,
        nextStep: { action: "Continue", owner: "operator", resolvesWhen: "Done" },
      }) as never;
    const actions = workspaceActions({
      businessId,
      hub: hub([], [], "tenant-a"),
      judgment: judgment({
        runs: [run("same-tenant", "tenant-a"), run("other-tenant", "tenant-b")],
      }),
      records: [],
      executionError: null,
    });
    expect(actions.map((action) => action.id)).toContain("judgment-run:same-tenant:running");
    expect(actions.map((action) => action.id)).not.toContain("judgment-run:other-tenant:running");
  });
});
