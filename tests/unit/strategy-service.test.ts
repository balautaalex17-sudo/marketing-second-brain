import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  business: vi.fn(),
  hub: vi.fn(),
  context: vi.fn(),
  execution: vi.fn(),
  judgment: vi.fn(),
  readJudgment: vi.fn(),
  read: vi.fn(),
  write: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/operator/overview-service", () => ({ loadOperatorBusiness: mocks.business }));
vi.mock("@/lib/operator/knowledge-service", () => ({ loadKnowledgeHub: mocks.hub }));
vi.mock("@/lib/operator/intelligence", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/operator/intelligence")>()),
  connectedIntelligence: mocks.context,
}));
vi.mock("@/lib/execution/service", () => ({ loadExecutionWorkspace: mocks.execution }));
vi.mock("@/lib/ai-judgment/server", () => ({
  judgmentWorkspaceView: mocks.judgment,
  readJudgment: mocks.readJudgment,
}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ rpc: mocks.read }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({ rpc: mocks.write }),
}));
import { loadStrategyWorkspace, saveStrategy } from "@/lib/strategy/service";
import { strategySample } from "@/lib/strategy/sample";
import { emptyStrategy } from "@/lib/strategy/model";
import { parseExecutionRecord } from "@/lib/execution/validation";
import { blankResearch } from "@/lib/research/contracts";

const businessId = "30000000-0000-4000-8000-000000000001";
const tenantId = "20000000-0000-4000-8000-000000000001";
const userId = "10000000-0000-4000-8000-000000000001";
const cycleCommand = { type: "cycle", title: "Q4", capacity: 2, nextReview: "" } as const;
function business(role = "owner", archived_at: string | null = null) {
  return {
    business: { id: businessId, archived_at },
    tenant: { tenantId, userId },
    membership: { role },
  };
}
function savedSample() {
  const state = strategySample().state;
  state.tenantId = tenantId;
  state.businessId = businessId;
  mocks.read.mockResolvedValue({ data: state, error: null });
  return state;
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.business.mockResolvedValue(business());
  mocks.hub.mockResolvedValue({ runs: [] });
  mocks.context.mockReturnValue(strategySample().context);
  mocks.execution.mockResolvedValue({ records: [] });
  mocks.judgment.mockResolvedValue({ runs: [] });
  mocks.read.mockResolvedValue({ data: null, error: null });
  mocks.write.mockImplementation(async (_name, args) => ({ data: args.p_state, error: null }));
});
describe("authenticated strategy persistence", () => {
  it("saves research in the existing atomic aggregate using the server identity", async () => {
    const result = await saveStrategy(businessId, "", 0, {
      type: "research",
      command: {
        action: "save",
        id: "",
        input: { ...blankResearch("question"), title: "What should we investigate first?" },
        reason: "Start with evidence",
      },
    });
    expect(mocks.write).toHaveBeenCalledTimes(1);
    const [rpc, args] = mocks.write.mock.calls[0];
    expect(rpc).toBe("save_strategy_workspace");
    expect(args.p_execution).toBeNull();
    expect(args.p_expected_revision).toBe(0);
    expect(result.state.cycles[0].research?.[0]).toMatchObject({
      createdBy: userId,
      status: "In progress",
    });
    expect(result.state.cycles[0].events[0]).toMatchObject({
      action: "research",
      actor: userId,
      detail: "Recorded question: Start with evidence",
    });
  });
  it("uses the authenticated identity and expected revision for the sole atomic write", async () => {
    const result = await saveStrategy(businessId, "", 0, cycleCommand);
    expect(result.state).toMatchObject({ tenantId, businessId, revision: 1 });
    expect(result.state.cycles[0].events[0].actor).toBe(userId);
    expect(mocks.write).toHaveBeenCalledExactlyOnceWith("save_strategy_workspace", {
      p_business_id: businessId,
      p_tenant_id: tenantId,
      p_actor_id: userId,
      p_expected_revision: 0,
      p_request_id: expect.any(String),
      p_state: result.state,
      p_execution: null,
    });
  });
  it("fails closed for unavailable storage, foreign stored scope, viewers and archived businesses", async () => {
    mocks.read.mockResolvedValueOnce({ data: null, error: { message: "missing function" } });
    await expect(saveStrategy(businessId, "", 0, cycleCommand)).rejects.toThrow(/unavailable/);
    mocks.read.mockResolvedValueOnce({ data: emptyStrategy("foreign", businessId), error: null });
    await expect(saveStrategy(businessId, "", 0, cycleCommand)).rejects.toThrow(/validated/);
    mocks.business.mockResolvedValueOnce(business("viewer"));
    await expect(saveStrategy(businessId, "", 0, cycleCommand)).rejects.toThrow(/read-only/);
    mocks.business.mockResolvedValueOnce(business("owner", "2026-09-25"));
    await expect(saveStrategy(businessId, "", 0, cycleCommand)).rejects.toThrow(/read-only/);
    expect(mocks.write).not.toHaveBeenCalled();
  });
  it("does not write over a newer revision or report a failed save as successful", async () => {
    const state = savedSample();
    await expect(
      saveStrategy(businessId, "sample-cycle", state.revision + 1, { type: "review" }),
    ).rejects.toThrow(/another session/);
    expect(mocks.write).not.toHaveBeenCalled();
    mocks.write.mockResolvedValueOnce({
      data: null,
      error: { code: "40001", message: "conflict" },
    });
    await expect(
      saveStrategy(businessId, "sample-cycle", state.revision, { type: "review" }),
    ).rejects.toThrow(/Another session/);
    mocks.write.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "revoked" } });
    await expect(
      saveStrategy(businessId, "sample-cycle", state.revision, { type: "review" }),
    ).rejects.toThrow(/permissions/);
  });
  it("creates a valid unapproved research draft in the same save and reuses its stable link", async () => {
    const state = savedSample();
    const command = {
      type: "investigate",
      target: "p3",
      question: "Where do new users stop?",
    } as const;
    const result = await saveStrategy(businessId, "sample-cycle", state.revision, command);
    const record = parseExecutionRecord(mocks.write.mock.calls[0][1].p_execution);
    expect(record).toMatchObject({
      tenantId,
      businessId,
      workType: "research_study",
      state: "draft",
    });
    expect(record.versions[0].plan.methodology).toBe("exploratory");
    expect(result.state.cycles[0].investigations.p3).toBe(record.id);
    mocks.read.mockResolvedValue({ data: result.state, error: null });
    mocks.execution.mockResolvedValue({ records: [record] });
    const retry = await saveStrategy(businessId, "sample-cycle", result.state.revision, command);
    expect(retry.state.revision).toBe(result.state.revision);
    expect(mocks.write).toHaveBeenCalledTimes(1);
  });
  it("cannot persist a research link independently after the atomic save fails", async () => {
    const state = savedSample();
    mocks.write.mockResolvedValue({
      data: null,
      error: { message: "execution store unavailable" },
    });
    await expect(
      saveStrategy(businessId, "sample-cycle", state.revision, {
        type: "investigate",
        target: "p3",
        question: "Observe setup",
      }),
    ).rejects.toThrow(/not saved/);
    expect(state.cycles[0].investigations.p3).toBeUndefined();
    expect(mocks.write).toHaveBeenCalledTimes(1);
  });
  it("invalidates a referenced record when its supporting source changes", async () => {
    const context = strategySample().context;
    mocks.context.mockReturnValue(context);
    const record = context.records.find(
      (r) => r.sourceIds.length && context.sources.some((s) => s.id === r.sourceIds[0]),
    )!;
    expect(record).toBeDefined();
    const first = await loadStrategyWorkspace(businessId);
    const source = context.sources.find((s) => s.id === record.sourceIds[0])!;
    source.description += " Revised source evidence.";
    const second = await loadStrategyWorkspace(businessId);
    expect(second.references.find((r) => r.id === record.id)!.version).not.toBe(
      first.references.find((r) => r.id === record.id)!.version,
    );
  });
});
