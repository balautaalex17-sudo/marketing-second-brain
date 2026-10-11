import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createSupabaseAdminClient: vi.fn() }));
vi.mock("@/lib/strategy/service", () => ({ loadStrategyWorkspace: vi.fn() }));
vi.mock("@/lib/execution/service", () => ({
  loadExecutionWorkspace: vi.fn(),
  executeStoredCommand: vi.fn(),
}));
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { loadStrategyWorkspace } from "@/lib/strategy/service";
import { loadExecutionWorkspace, executeStoredCommand } from "@/lib/execution/service";
import {
  loadDeliveryWorkspace,
  saveDelivery,
  saveMarketingExecution,
} from "@/lib/delivery/service";
import { deliverySample } from "@/lib/delivery/sample";
import { currentVersion } from "@/lib/execution/contracts";

const requestId = "e0000000-0000-4000-8000-000000000001";
let view: ReturnType<typeof deliverySample>;
const capability = vi.fn();
const persist = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  view = deliverySample();
  view.sample = false;
  view.state.businessId = view.actor.businessId = "e0000000-0000-4000-8000-000000000002";
  view.execution.forEach((r) => {
    r.mode = "authenticated";
    r.businessId = view.state.businessId;
  });
  vi.mocked(loadStrategyWorkspace).mockImplementation(async () => view);
  vi.mocked(loadExecutionWorkspace).mockImplementation(async () => ({
    actor: { ...view.actor, mode: "authenticated" },
    archived: false,
    records: view.execution,
  }));
  capability.mockResolvedValue({ data: 1, error: null });
  persist.mockImplementation(async (_name, args) => ({ data: args.p_state, error: null }));
  vi.mocked(createSupabaseServerClient).mockResolvedValue({ rpc: capability } as unknown as Awaited<
    ReturnType<typeof createSupabaseServerClient>
  >);
  vi.mocked(createSupabaseAdminClient).mockReturnValue({ rpc: persist } as unknown as ReturnType<
    typeof createSupabaseAdminClient
  >);
});
const saveIncident = () =>
  saveDelivery(
    view.state.businessId,
    view.state.cycles[0].id,
    view.state.revision,
    {
      type: "incident",
      recordId: view.execution[0].id,
      title: "Verify source freshness",
      owner: "Operator",
    },
    requestId,
  );
describe("authenticated delivery boundary", () => {
  it("shows a read-only migration state and refuses saves if the capability is absent", async () => {
    capability.mockResolvedValue({ data: null, error: { code: "42883", message: "missing" } });
    expect((await loadDeliveryWorkspace(view.state.businessId)).readOnly).toBe(true);
    await expect(saveIncident()).rejects.toThrow(/migration/);
    expect(persist).not.toHaveBeenCalled();
  });
  it("uses the authenticated actor, revision, and source execution pins in the atomic save", async () => {
    const result = await saveIncident();
    const args = persist.mock.calls[0][1];
    expect(args.p_actor_id).toBe(view.actor.id);
    expect(args.p_expected_revision).toBe(view.state.revision);
    expect(args.p_execution_pins).toEqual(
      view.execution.map((r) => ({ id: r.id, revision: r.revision })),
    );
    expect(result.state.cycles[0].events.at(-1)?.actor).toBe(view.actor.id);
    expect(result.state.revision).toBe(view.state.revision + 1);
  });
  it("does not report success when PostgreSQL rejects a concurrent edit", async () => {
    persist.mockResolvedValue({ data: null, error: { code: "40001", message: "conflict" } });
    await expect(saveIncident()).rejects.toThrow(/changed in another session/);
  });
  it("rejects viewer writes and editor approvals before privileged persistence", async () => {
    view.actor.role = "viewer";
    await expect(saveIncident()).rejects.toThrow(/read-only/);
    view.actor.role = "editor";
    await expect(
      saveDelivery(
        view.state.businessId,
        view.state.cycles[0].id,
        view.state.revision,
        {
          type: "decide",
          id: "sample-proposal",
          decision: "Approved",
          reason: "Attempted approval",
          reconsider: "",
        },
        requestId,
      ),
    ).rejects.toThrow(/owner or admin/);
    expect(persist).not.toHaveBeenCalled();
  });
  it("rejects an out-of-workspace asset binding before any execution mutation", async () => {
    const record = view.execution.find((r) => r.workType === "campaign")!;
    const plan = structuredClone(currentVersion(record).plan);
    plan.marketing!.bindings = [
      { recordId: "e0000000-0000-4000-8000-000000000099", version: 1, assetId: "foreign" },
    ];
    await expect(
      saveMarketingExecution(
        view.state.businessId,
        record.id,
        record.revision,
        { type: "edit", plan },
        requestId,
      ),
    ).rejects.toThrow(/unavailable/);
    expect(executeStoredCommand).not.toHaveBeenCalled();
  });
  it("returns a recorded retry without applying the consequence again", async () => {
    const result = await saveIncident();
    view.state = result.state;
    persist.mockClear();
    await saveIncident();
    expect(persist).not.toHaveBeenCalled();
    expect(view.state.cycles[0].events.filter((e) => e.id === requestId)).toHaveLength(1);
  });
});
