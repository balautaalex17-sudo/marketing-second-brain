import { describe, expect, it } from "vitest";
import {
  applyStrategyCommand,
  blockers,
  commitmentStatus,
  executionState,
  staleDecisions,
  strategySentence,
  summary,
} from "@/lib/strategy/model";
import { strategySample } from "@/lib/strategy/sample";
import { strategySchema, type StrategyCommand } from "@/lib/strategy/contracts";

function setup() {
  const view = strategySample();
  let state = view.state;
  let serial = 0;
  const run = (command: StrategyCommand, linked = "", actor = view.actor) => {
    state = applyStrategyCommand(
      state,
      "sample-cycle",
      command,
      actor,
      view.references,
      view.execution,
      `2026-09-26T10:00:${String(serial++).padStart(2, "0")}.000Z`,
      `operation-${serial}`,
      linked,
    );
    return state;
  };
  return { view, run, current: () => state, cycle: () => state.cycles[0] };
}
describe("connected strategy decisions", () => {
  it("validates the shared fixture and derives counts without invented measurements", () => {
    const { view, cycle } = setup();
    expect(strategySchema.parse(view.state)).toEqual(view.state);
    const data = summary(cycle(), [], view.references, view.actor.id);
    expect(data.counts.All).toBe(8);
    expect(data.counts.Approved).toBe(2);
    expect(data.now).toHaveLength(1);
    expect(data.inProgress).toBe(1);
    expect(data.attention.every((p) => p.state !== "Approved")).toBe(true);
    expect(cycle().stages[0]).toMatchObject({ value: "", assessment: "Not measured" });
  });
  it("draft changes leave Focus unchanged, applying versions the strategy and flags commitments", () => {
    const t = setup();
    const oldSentence = strategySentence(t.cycle());
    t.run({
      type: "draft",
      section: "goal",
      values: { Outcome: "Improve completion" },
      rationale: "Reviewed source",
      alternatives: "Keep original",
      evidenceIds: ["k1"],
    });
    expect(strategySentence(t.cycle())).toBe(oldSentence);
    const id = t.cycle().drafts[0].draftId;
    t.run({ type: "apply", section: "goal", draftId: id });
    expect(t.cycle().strategyVersion).toBe(2);
    expect(strategySentence(t.cycle())).toContain("improve completion");
    expect(
      t
        .cycle()
        .priorities.filter((p) => p.state === "Approved")
        .every((p) => p.reviewRequired),
    ).toBe(true);
    expect(t.cycle().priorities[0].commitment?.implementation).toBe("In progress");
    expect(() => t.run({ type: "apply", section: "goal", draftId: id })).toThrow(/changed/);
  });
  it("approving twice keeps one identity and does not allocate or start work", () => {
    const t = setup();
    const approve = {
      type: "decide",
      id: "p3",
      decision: "Approved",
      reason: "Review supports this",
      reconsider: "",
    } as const;
    t.run(approve);
    t.run(approve);
    expect(t.cycle().priorities.filter((p) => p.id === "p3")).toHaveLength(1);
    expect(t.cycle().priorities.find((p) => p.id === "p3")!.commitment).toMatchObject({
      horizon: "Next",
      implementation: "Not started",
      executionId: "",
    });
    const data = summary(t.cycle(), [], t.view.references, t.view.actor.id);
    expect(data.counts.Approved).toBe(3);
    expect(data.now).toHaveLength(1);
  });
  it("checks dependencies and capacity, while completion is separate from outcome review", () => {
    const t = setup();
    expect(commitmentStatus(t.cycle(), t.cycle().priorities[1], [])).toBe("Waiting");
    expect(summary(t.cycle(), [], t.view.references, t.view.actor.id).blocked).toBe(0);
    expect(() =>
      t.run({ type: "move", id: "p2", horizon: "Now", reason: "Start", condition: "" }),
    ).toThrow(/Resolve before allocating/);
    t.run({ type: "complete", id: "p1", reason: "Event coverage checked" });
    expect(t.cycle().priorities[0].commitment?.outcomeReview).toBe("Pending");
    expect(blockers(t.cycle(), t.cycle().priorities[1], [])).toEqual([]);
    expect(commitmentStatus(t.cycle(), t.cycle().priorities[1], [])).toBe("Not started");
    expect(executionState(t.cycle().priorities[1], [])).toBe("Not started");
    t.run({ type: "move", id: "p2", horizon: "Now", reason: "Dependency resolved", condition: "" });
    t.run({ type: "settings", title: "Cycle", capacity: 1, nextReview: "" });
    t.run({ type: "decide", id: "p3", decision: "Approved", reason: "Reviewed", reconsider: "" });
    expect(() =>
      t.run({ type: "move", id: "p3", horizon: "Now", reason: "Start", condition: "" }),
    ).toThrow(/Capacity is full/);
    expect(() =>
      t.run({ type: "review_outcome", id: "p1", finding: "Outcome unmeasured", evidenceIds: [] }),
    ).toThrow(/Link the result evidence/);
    t.run({
      type: "review_outcome",
      id: "p1",
      finding: "No causal effect measured; validate next cohort",
      evidenceIds: ["activation-measurement"],
    });
    expect(t.cycle().priorities[0].commitment?.outcomeReview).toBe("Reviewed");
  });
  it("persists deferred conditions but excludes deferred proposals from the roadmap", () => {
    const t = setup();
    expect(() =>
      t.run({ type: "decide", id: "p3", decision: "Deferred", reason: "Wait", reconsider: "" }),
    ).toThrow(/condition/);
    t.run({
      type: "decide",
      id: "p3",
      decision: "Deferred",
      reason: "Await reviewed events",
      reconsider: "Review on Oct 15",
    });
    const saved = strategySchema.parse(JSON.parse(JSON.stringify(t.current())));
    expect(saved.cycles[0].priorities[2]).toMatchObject({
      state: "Deferred",
      reconsider: "Review on Oct 15",
      commitment: null,
    });
    expect(summary(t.cycle(), [], t.view.references, t.view.actor.id).commitments).toHaveLength(2);
    expect(() =>
      t.run({
        type: "decide",
        id: "p1",
        decision: "Deferred",
        reason: "Stop",
        reconsider: "Later",
      }),
    ).toThrow(/approved commitment/);
  });
  it("creates a single linked investigation and requires persistence before success", () => {
    const t = setup();
    const c = { type: "investigate", target: "p3", question: "Observe setup completion" } as const;
    expect(() => t.run(c)).toThrow(/storage is unavailable/);
    t.run(c, "research-draft");
    const rev = t.current().revision;
    t.run(c, "different-draft");
    expect(t.current().revision).toBe(rev);
    expect(t.cycle().priorities[2].investigationId).toBe("research-draft");
    expect(t.cycle().investigations.p3).toBe("research-draft");
  });
  it("rejects cross-tenant, viewer, editor-review and foreign-reference writes", () => {
    const t = setup();
    expect(() => t.run({ type: "review" }, "", { ...t.view.actor, tenantId: "foreign" })).toThrow(
      /scope/,
    );
    expect(() => t.run({ type: "review" }, "", { ...t.view.actor, role: "viewer" })).toThrow(
      /Read-only/,
    );
    expect(() =>
      t.run({ type: "decide", id: "p3", decision: "Approved", reason: "No", reconsider: "" }, "", {
        ...t.view.actor,
        role: "editor",
      }),
    ).toThrow(/owner or admin/);
    expect(() =>
      t.run({
        type: "draft",
        section: "goal",
        values: { Outcome: "Goal" },
        rationale: "Rationale",
        alternatives: "",
        evidenceIds: ["foreign"],
      }),
    ).toThrow(/unavailable/);
  });
  it("detects evidence changes without rewriting the recorded rationale", () => {
    const t = setup();
    const changed = t.view.references.map((r) =>
      r.id === "activation-measurement" ? { ...r, version: "new" } : r,
    );
    expect(staleDecisions(t.cycle(), changed)).toEqual(["p1", "p2"]);
    expect(t.cycle().priorities[0].reason).toContain("Sample approval");
  });
  it("does not infer completion or dependency readiness from an unavailable execution record", () => {
    const t = setup();
    const priority = t.cycle().priorities[0];
    priority.commitment!.executionId = "unavailable-work";
    priority.commitment!.implementation = "Completed";
    expect(executionState(priority, [])).toBe("Unavailable");
    expect(blockers(t.cycle(), priority, [])[0]).toContain("unavailable");
    expect(blockers(t.cycle(), t.cycle().priorities[1], [])).toContain(priority.title);
    expect(() =>
      t.run({ type: "move", id: "p2", horizon: "Now", reason: "Start", condition: "" }),
    ).toThrow(/Resolve before allocating/);
  });
  it("stores per-user review points and refuses unsupported measurements", () => {
    const t = setup();
    t.run({ type: "review" });
    expect(summary(t.cycle(), [], t.view.references, t.view.actor.id).changes).toHaveLength(0);
    expect(summary(t.cycle(), [], t.view.references, "another").changes.length).toBeGreaterThan(0);
    expect(() =>
      t.run({ type: "stage", main: false, stage: { ...t.cycle().stages[0], value: "0" } }),
    ).toThrow(/definition, window, date and source/);
  });
});
