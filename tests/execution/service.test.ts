import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/operator/overview-service", () => ({ loadOperatorBusiness: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));
import { executeStoredCommand, type ExecutionStore } from "@/lib/execution/service";
import { blankPlan, demoRecords } from "@/lib/execution/demo";
import { currentVersion, type Actor } from "@/lib/execution/contracts";
import { applyCommand } from "@/lib/execution/workflow";
import { parseExecutionRecord } from "@/lib/execution/validation";
import { addExecutionToBrain, executionActivity } from "@/lib/execution/projections";

const actor: Actor = {
  id: "10000000-0000-4000-8000-000000000001",
  tenantId: "20000000-0000-4000-8000-000000000001",
  businessId: "30000000-0000-4000-8000-000000000001",
  role: "owner",
  mode: "authenticated",
};
const id = "40000000-0000-4000-8000-000000000001";
const requestId = "50000000-0000-4000-8000-000000000001";
const at = "2026-09-07T15:00:00.000Z";
function store() {
  const persist = vi.fn(async (record) => record);
  const adapter: ExecutionStore = {
    load: async () => ({ actor, archived: false, records: [] }),
    persist,
  };
  return { adapter, persist };
}
describe("authoritative guided execution boundary", () => {
  it("persists server-generated identity and the optimistic revision", async () => {
    const { adapter, persist } = store();
    const record = await executeStoredCommand(
      adapter,
      {
        id,
        revision: 0,
        requestId,
        command: {
          type: "create",
          workType: "operational_verification",
          plan: blankPlan("authenticated"),
        },
      },
      at,
    );
    expect(record.mode).toBe("authenticated");
    expect(record.events[0].actor).toBe(actor.id);
    expect(persist).toHaveBeenCalledWith(record, 0, requestId, actor);
    expect(parseExecutionRecord(record)).toEqual(record);
  });
  it("rejects client-supplied authority and unknown fields", async () => {
    const { adapter, persist } = store();
    const command = {
      type: "create" as const,
      workType: "operational_verification" as const,
      plan: blankPlan("authenticated"),
      actor: { role: "owner" },
      confirmation: "confirmed_executed",
    };
    await expect(
      executeStoredCommand(adapter, { id, revision: 0, requestId, command }, at),
    ).rejects.toThrow();
    expect(persist).not.toHaveBeenCalled();
  });
  it("saves an experiment design without granting Ledger execution authority", async () => {
    const { adapter, persist } = store();
    const draft = await executeStoredCommand(
        adapter,
        {
          id,
          revision: 0,
          requestId,
          command: {
            type: "create",
            workType: "experiment",
            plan: { ...blankPlan("authenticated"), methodology: "controlled" },
          },
        },
        at,
      );
    expect(draft.state).toBe("draft");
    expect(draft.attempts).toHaveLength(0);
    adapter.load = async () => ({ actor, records: [draft], archived: false });
    persist.mockClear();
    await expect(executeStoredCommand(adapter, { id, revision: draft.revision, requestId, command: { type: "start" } }, at)).rejects.toThrow(/Ledger adapter/);
    expect(persist).not.toHaveBeenCalled();
  });
  it("rejects cross-business campaign and learning references", async () => {
    for (const extra of [
      { campaignId: "60000000-0000-4000-8000-000000000001" },
      { sourceLearningId: "another-business-learning" },
    ]) {
      const { adapter, persist } = store();
      await expect(
        executeStoredCommand(
          adapter,
          {
            id,
            revision: 0,
            requestId,
            command: {
              type: "create",
              workType: "research_study",
              plan: { ...blankPlan("authenticated"), methodology: "qualitative", ...extra },
            },
          },
          at,
        ),
      ).rejects.toThrow(/this business/);
      expect(persist).not.toHaveBeenCalled();
    }
  });
  it("rejects stale revisions and archived businesses without writing", async () => {
    const { adapter, persist } = store();
    await expect(
      executeStoredCommand(
        adapter,
        { id, revision: 2, requestId, command: { type: "cancel", reason: "test" } },
        at,
      ),
    ).rejects.toThrow(/Reload/);
    adapter.load = async () => ({ actor, records: [], archived: true });
    await expect(
      executeStoredCommand(
        adapter,
        {
          id,
          revision: 0,
          requestId,
          command: {
            type: "create",
            workType: "operational_verification",
            plan: blankPlan("authenticated"),
          },
        },
        at,
      ),
    ).rejects.toThrow(/Archived/);
    expect(persist).not.toHaveBeenCalled();
  });
  it("never accepts an operator-created provider receipt", () => {
    const record = applyCommand(
      null,
      { type: "create", workType: "operational_verification", plan: blankPlan("authenticated") },
      actor,
      id,
      requestId,
      at,
    );
    expect(() =>
      applyCommand(
        record,
        { type: "provider_update", outcome: "confirmed", note: "Forged receipt" },
        actor,
        id,
        "second",
        at,
      ),
    ).toThrow(/Provider confirmations/);
  });
  it("rejects malformed nested saved state", () => {
    const record = demoRecords()[0];
    expect(() =>
      parseExecutionRecord({ ...record, attempts: [{ confirmation: "success" }] }),
    ).toThrow();
    expect(() => parseExecutionRecord({ ...record, revision: 99 })).toThrow();
  });
  it("projects the same records into audit and Brain without copying authority", () => {
    const records = demoRecords();
    const graph = addExecutionToBrain({ nodes: [], edges: [] }, records);
    expect(new Set(graph.edges.map((edge) => edge.id)).size).toBe(graph.edges.length);
    expect(
      graph.edges.some(
        (edge) =>
          edge.source === "source:pricing-current" && edge.target === "decision:offer-clarity",
      ),
    ).toBe(true);
    expect(graph.nodes.filter((n) => n.id.startsWith("execution:"))).toHaveLength(4);
    expect(graph.nodes.find((n) => n.id === `execution:${records[0].id}`)?.href).toContain(
      records[0].id,
    );
    expect(
      graph.edges.some(
        (e) => e.source === "source:pricing-current" && e.target === `execution:${records[0].id}`,
      ),
    ).toBe(true);
    expect(executionActivity(records)[0].recordId).toBe(records[0].id);
    expect(currentVersion(records[0]).plan.scope.status).toBe("synthetic");
  });
});
