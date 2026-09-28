import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ load: vi.fn(), business: vi.fn(), save: vi.fn() }));
vi.mock("@/lib/execution/service", () => ({
  loadExecutionWorkspace: mocks.load,
  saveExecutionCommand: mocks.save,
}));
vi.mock("@/lib/operator/overview-service", () => ({ loadOperatorBusiness: mocks.business }));
import { channelPortals, findChannel, recipesFor } from "@/lib/channels/catalog";
import { channelSetupSchema } from "@/lib/channels/contracts";
import { channelSetupPlan, channelWorkflowPlan } from "@/lib/channels/plans";
import { channelRecordId, prepareChannelWorkflow, saveChannelSetup } from "@/lib/channels/service";
import { currentVersion, type Actor, type ExecutionRecord } from "@/lib/execution/contracts";
import { applyCommand } from "@/lib/execution/workflow";
import { parseExecutionRecord } from "@/lib/execution/validation";

const businessId = "00000000-0000-4000-8000-000000000501";
const otherBusinessId = "00000000-0000-4000-8000-000000000502";
const actor: Actor = {
  id: "owner",
  tenantId: "tenant-one",
  businessId,
  mode: "authenticated",
  role: "owner",
};
const business = { name: "Disposable learning business", website_url: "https://example.com" };
const setup = { channelId: "tiktok" as const, profileUrl: "", completedSteps: [], notes: "" };
let records: ExecutionRecord[];
beforeEach(() => {
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-only-not-a-real-key");
  records = [];
  mocks.load.mockReset().mockImplementation(async () => ({ actor, records, archived: false }));
  mocks.business.mockReset().mockResolvedValue({ business });
  mocks.save.mockReset().mockImplementation(async (_businessId, id, revision, command) => {
    const result = applyCommand(
      records.find((row) => row.id === id) ?? null,
      command,
      actor,
      id,
      crypto.randomUUID(),
      "2026-09-17T12:00:00.000Z",
    );
    expect(result.revision).toBe(revision + 1);
    records = [...records.filter((row) => row.id !== id), result];
    return result;
  });
});

describe("channel preparation boundaries", () => {
  it("rejects forged checklist steps and unsafe or credential-bearing links", () => {
    for (const profileUrl of [
      "javascript:alert(1)",
      "http://tiktok.com/a",
      "https://tiktok.com.evil.test/a",
      "https://owner:secret@tiktok.com/a",
      "https://tiktok.com/a?access_token=secret",
      "https://tiktok.com/a#token",
      "https://tiktok.com:8443/a",
    ]) {
      expect(channelSetupSchema.safeParse({ ...setup, profileUrl }).success).toBe(false);
    }
    expect(
      channelSetupSchema.safeParse({ ...setup, profileUrl: "https://www.tiktok.com/@example" })
        .success,
    ).toBe(true);
    expect(channelSetupSchema.safeParse({ ...setup, completedSteps: ["connected"] }).success).toBe(
      false,
    );
    expect(
      channelSetupSchema.safeParse({ ...setup, completedSteps: ["account", "account"] }).success,
    ).toBe(false);
  });
  it("never infers provider authority from a completed checklist or draft", () => {
    for (const channel of channelPortals) {
      const plan = channelSetupPlan(business, channel, "operator-reported account", {
        ...setup,
        channelId: channel.id,
        completedSteps: channel.steps.map((step) => step.id),
      });
      expect(plan.prerequisitesResolved).toBe(false);
      expect(plan.evidenceState).toBe("unknown");
      for (const recipe of recipesFor(channel)) {
        const draft = channelWorkflowPlan(business, channel, recipe.id, plan);
        expect(draft.budget.authorityCapMinor).toBe(0);
        expect(draft.budget.lifetimeMinor).toBe(0);
        expect(draft.prerequisitesResolved).toBe(false);
        const record = applyCommand(
          null,
          { type: "create", workType: "operational_verification", plan: draft },
          actor,
          crypto.randomUUID(),
          crypto.randomUUID(),
          "2026-09-17T12:00:00.000Z",
        );
        expect(record.state).toBe("draft");
        expect(record.attempts).toEqual([]);
        expect(parseExecutionRecord(record)).toEqual(record);
      }
    }
    expect(() => channelWorkflowPlan(business, findChannel("tiktok")!, "campaign")).toThrow(
      "not available",
    );
  });
  it("saves immutable setup versions, rejects stale writes and deduplicates unchanged saves", async () => {
    const first = await saveChannelSetup(businessId, { revision: 0, account: "", setup });
    expect(currentVersion(first).plan.channelSetup).toEqual(setup);
    const second = await saveChannelSetup(businessId, {
      revision: 1,
      account: "",
      setup: { ...setup, notes: "Account ownership still unverified." },
    });
    expect(second.versions).toHaveLength(2);
    expect(second.versions[0]).toEqual(first.versions[0]);
    await expect(saveChannelSetup(businessId, { revision: 1, account: "", setup })).rejects.toThrow(
      "another tab",
    );
    await saveChannelSetup(businessId, {
      revision: 2,
      account: "",
      setup: { ...setup, notes: "Account ownership still unverified." },
    });
    expect(mocks.save).toHaveBeenCalledTimes(2);
  });
  it("creates one scoped work item when preparing the same workflow twice", async () => {
    const first = await prepareChannelWorkflow(businessId, {
      channelId: "tiktok",
      recipeId: "content",
    });
    const second = await prepareChannelWorkflow(businessId, {
      channelId: "tiktok",
      recipeId: "content",
    });
    expect(first.id).toBe(second.id);
    expect(mocks.save).toHaveBeenCalledTimes(1);
    expect(channelRecordId(actor.tenantId, businessId, "same")).not.toBe(
      channelRecordId(actor.tenantId, otherBusinessId, "same"),
    );
    expect(channelRecordId(actor.tenantId, businessId, "same")).not.toBe(
      channelRecordId("tenant-two", businessId, "same"),
    );
  });
  it("refuses read-only, archived and unconfigured writes before persistence", async () => {
    mocks.load.mockResolvedValueOnce({
      actor: { ...actor, role: "viewer" },
      records: [],
      archived: false,
    });
    await expect(saveChannelSetup(businessId, { revision: 0, account: "", setup })).rejects.toThrow(
      "read only",
    );
    mocks.load.mockResolvedValueOnce({ actor, records: [], archived: true });
    await expect(
      prepareChannelWorkflow(businessId, { channelId: "tiktok", recipeId: "content" }),
    ).rejects.toThrow("read only");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    await expect(saveChannelSetup(businessId, { revision: 0, account: "", setup })).rejects.toThrow(
      "private database server setting",
    );
    expect(mocks.save).not.toHaveBeenCalled();
  });
  it("rechecks business access on every action", async () => {
    mocks.load.mockRejectedValueOnce(new Error("Business access denied"));
    await expect(
      prepareChannelWorkflow(otherBusinessId, { channelId: "tiktok", recipeId: "content" }),
    ).rejects.toThrow("Business access denied");
    expect(mocks.save).not.toHaveBeenCalled();
  });
});
