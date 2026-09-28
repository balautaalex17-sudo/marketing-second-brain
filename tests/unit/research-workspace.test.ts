import { describe, expect, it } from "vitest";
import { researchSample } from "@/lib/research/sample";
import { blankResearch, type ResearchCommand } from "@/lib/research/contracts";
import { researchInputSchema } from "@/lib/research/contracts";
import { enrichResearchContext, evidenceFor, researchReferences } from "@/lib/research/model";
import { applyStrategyCommand, emptyStrategy, staleDecisions } from "@/lib/strategy/model";
import { strategySchema, type StrategyActor } from "@/lib/strategy/contracts";

function setup() {
  const view = researchSample();
  let state = view.state;
  let serial = 0;
  const run = (command: ResearchCommand, actor = view.actor) => {
    serial++;
    state = applyStrategyCommand(
      state,
      state.cycles[0]?.id ?? "",
      { type: "research", command },
      actor,
      researchReferences(state, view.references, true),
      [],
      `2026-09-27T11:${String(serial).padStart(2, "0")}:00Z`,
      `research-operation-${serial}`,
    );
    return state;
  };
  return { view, run, state: () => state, cycle: () => state.cycles[0] };
}
describe("research feeds strategy through shared records", () => {
  it("reads existing planning records without requiring a parallel research store", () => {
    const t = setup();
    delete t.view.state.cycles[0].research;
    expect(strategySchema.parse(t.view.state)).toEqual(t.view.state);
  });
  it("can begin research before any strategy or planning decision exists", () => {
    const view = researchSample();
    const state = applyStrategyCommand(
      emptyStrategy("sample", "sample"),
      "",
      {
        type: "research",
        command: {
          action: "save",
          id: "",
          input: { ...blankResearch("question"), title: "What remains unknown?" },
          reason: "Start gathering evidence",
        },
      },
      view.actor,
      view.references,
      [],
      "2026-09-27T10:00:00Z",
      "first",
    );
    expect(state.cycles[0]).toMatchObject({
      choices: [],
      priorities: [],
      capacity: null,
      research: [{ title: "What remains unknown?" }],
    });
    expect(state.cycles[0].events).toHaveLength(1);
  });
  it("sends an opportunity once, preserves evidence, and requires Strategy approval for Roadmap", () => {
    const t = setup();
    const before = t.cycle().priorities.length;
    const command = {
      action: "send",
      id: "opportunity-premium",
      outcome: "Learn whether paid feedback has demand",
      reason: "Evidence warrants a decision",
      stageId: "",
    } as const;
    t.run(command);
    const revision = t.state().revision;
    const candidate = t.cycle().priorities.at(-1)!;
    expect(candidate).toMatchObject({
      sourceKey: "opportunity:opportunity-premium",
      state: "Ready to decide",
      commitment: null,
    });
    expect(candidate.evidenceIds).toContain("research:opportunity-premium");
    expect(candidate.evidenceIds).toContain("research:finding-time");
    t.run(command);
    expect(t.state().revision).toBe(revision);
    expect(t.cycle().priorities).toHaveLength(before + 1);
    const approved = applyStrategyCommand(
      t.state(),
      t.cycle().id,
      {
        type: "decide",
        id: candidate.id,
        decision: "Approved",
        reason: "Reviewed evidence and unknowns",
        reconsider: "",
      },
      t.view.actor,
      researchReferences(t.state(), t.view.references, true),
      [],
      "2026-09-27T12:00:00Z",
      "approve",
    );
    expect(approved.cycles[0].priorities.at(-1)?.commitment?.horizon).toBe("Next");
  });
  it("keeps an opportunity out of priorities while validation is missing", () => {
    const t = setup();
    expect(() =>
      t.run({ action: "status", id: "opportunity-async", status: "Ready", reason: "A hunch" }),
    ).toThrow(/Validate/);
    expect(() =>
      t.run({
        action: "send",
        id: "opportunity-async",
        outcome: "Test",
        reason: "A hunch",
        stageId: "",
      }),
    ).toThrow(/Ready/);
    expect(() =>
      t.run({
        action: "status",
        id: "opportunity-async",
        status: "Sent to priorities",
        reason: "Skip review",
      }),
    ).toThrow(/dedicated/);
  });
  it("rejects foreign references, cycle links, self links, viewers and foreign actors", () => {
    const t = setup();
    const command = {
      action: "save",
      id: "",
      input: { ...blankResearch("question"), title: "Question" },
      reason: "Investigate",
    } as const;
    expect(() =>
      t.run({ ...command, input: { ...command.input, evidenceIds: ["foreign"] } }),
    ).toThrow(/unavailable/);
    expect(() =>
      t.run({ ...command, input: { ...command.input, linkedIds: ["another-cycle"] } }),
    ).toThrow(/outside/);
    expect(() => t.run(command, { ...t.view.actor, role: "viewer" })).toThrow(/Read-only/);
    expect(() => t.run(command, { ...t.view.actor, tenantId: "foreign" })).toThrow(/scope/);
    expect(t.state().revision).toBe(t.view.state.revision);
  });
  it("retains contradictory evidence and prevents an unsupported positive conclusion", () => {
    const t = setup();
    expect(() =>
      t.run({
        action: "conclude",
        id: "rq-premium",
        verdict: "Supported",
        conclusion: "Everyone wants feedback",
      }),
    ).toThrow(/contradiction/);
    t.run({
      action: "conclude",
      id: "rq-premium",
      verdict: "Mixed",
      conclusion: "Preferences differ; segment the offer test",
    });
    expect(t.cycle().research?.find((r) => r.id === "rq-premium")).toMatchObject({
      status: "Completed",
      verdict: "Mixed",
    });
    const context = enrichResearchContext(t.view.context, t.state());
    expect(context.records.find((r) => r.id === "a1")).toMatchObject({
      status: "Research: mixed",
      conflict: true,
    });
    expect(t.view.context.records.find((r) => r.id === "a1")?.status).not.toBe("Research: mixed");
  });
  it("only a reviewer can validate dated findings with evidence and promotes the same identity to Knowledge", () => {
    const t = setup();
    const command = {
      action: "validate",
      id: "finding-time",
      reason: "Reviewed the underlying interview",
    } as const;
    expect(() => t.run(command, { ...t.view.actor, role: "editor" } as StrategyActor)).toThrow(
      /owner or admin/,
    );
    t.run(command);
    const knowledge = enrichResearchContext(t.view.context, t.state()).records.find(
      (r) => r.id === "research:finding-time",
    );
    expect(knowledge).toMatchObject({
      kind: "knowledge",
      status: "Validated",
      title: "Some learners prefer independent practice",
    });
    expect(knowledge?.href).toContain("selected=finding-time");
    expect(t.cycle().events.at(-1)).toMatchObject({
      actor: t.view.actor.id,
      detail: "Validated finding as knowledge: Reviewed the underlying interview",
      evidenceIds: ["k1"],
    });
  });
  it("does not count an originating assumption as an evidence source", () => {
    const t = setup();
    const record = t.cycle().research!.find((r) => r.id === "rq-premium")!;
    const evidence = evidenceFor(t.cycle().research!, record, t.view.references);
    expect(evidence.sources).not.toContain("a1");
    expect(evidence.sources).toContain("k1");
    expect(evidence.supporting).toBe(1);
    expect(evidence.contradictory).toBe(1);
  });
  it("persists stance edits, removes prior validation and requests review of linked opportunities", () => {
    const t = setup();
    const finding = t.cycle().research!.find((r) => r.id === "finding-feedback")!;
    const input = researchInputSchema.parse(
      Object.fromEntries(
        Object.keys(blankResearch("finding")).map((key) => [
          key,
          finding[key as keyof typeof finding],
        ]),
      ),
    );
    t.run({
      action: "save",
      id: finding.id,
      input,
      stance: "Contradictory",
      reason: "Corrected interview interpretation",
    });
    expect(t.cycle().research!.find((r) => r.id === finding.id)).toMatchObject({
      stance: "Contradictory",
      status: "Recorded",
      validatedAt: "",
      validatedBy: "",
    });
    expect(t.cycle().research!.find((r) => r.id === "opportunity-premium")?.status).toBe(
      "Needs review",
    );
  });
  it("rejects validation based only on an assumption and requires provenance", () => {
    const t = setup();
    expect(() =>
      t.run({
        action: "finding",
        input: {
          ...blankResearch("finding"),
          title: "Unverified claim",
          linkedIds: ["rq-premium"],
        },
        stance: "Supporting",
        reason: "Observed",
      }),
    ).toThrow(/source and observation date/);
    t.run({
      action: "finding",
      input: {
        ...blankResearch("finding"),
        title: "Unverified claim",
        linkedIds: ["rq-premium"],
        source: "Interview",
        observedAt: "2026-09-27",
        evidenceIds: ["a1"],
      },
      stance: "Supporting",
      reason: "Observed",
    });
    const id = t.cycle().research!.at(-1)!.id;
    expect(() => t.run({ action: "validate", id, reason: "Guess" })).toThrow(/assumption alone/);
  });
  it("changes the evidence version when the underlying source or finding changes", () => {
    const t = setup();
    t.run({
      action: "send",
      id: "opportunity-premium",
      outcome: "Test demand",
      reason: "Review",
      stageId: "",
    });
    const candidate = t.cycle().priorities.at(-1)!;
    const references = researchReferences(t.state(), t.view.references, true);
    const approved = applyStrategyCommand(
      t.state(),
      t.cycle().id,
      {
        type: "decide",
        id: candidate.id,
        decision: "Approved",
        reason: "Reviewed",
        reconsider: "",
      },
      t.view.actor,
      references,
      [],
      "2026-09-27T12:00:00Z",
      "approve",
    );
    const changed = t.view.references.map((r) =>
      r.id === "k1" ? { ...r, version: "changed-source" } : r,
    );
    expect(
      staleDecisions(approved.cycles[0], researchReferences(approved, changed, true)),
    ).toContain(candidate.id);
  });
  it("requested strategy evidence appears as research and result reviews return to Knowledge", () => {
    const t = setup();
    const next = applyStrategyCommand(
      t.state(),
      t.cycle().id,
      { type: "investigate", target: "p3", question: "Where do learners stop?" },
      t.view.actor,
      t.view.references,
      [],
      "2026-09-27T12:00:00Z",
      "investigate",
      "execution-draft",
    );
    expect(next.cycles[0].research?.at(-1)).toMatchObject({
      kind: "question",
      title: "Where do learners stop?",
      executionId: "execution-draft",
      origin: "Priority",
    });
    const p = next.cycles[0].priorities.find((p) => p.commitment)!;
    p.commitment!.executionId = "";
    p.commitment!.implementation = "Completed";
    const result = applyStrategyCommand(
      next,
      t.cycle().id,
      {
        type: "review_outcome",
        id: p.id,
        finding: "Recorded outcome has limited scope",
        evidenceIds: ["k1"],
      },
      t.view.actor,
      t.view.references,
      [],
      "2026-09-27T13:00:00Z",
      "review-result",
    );
    expect(
      enrichResearchContext(t.view.context, result).records.find(
        (r) => r.id === "research:review-result",
      ),
    ).toMatchObject({ kind: "knowledge", description: "Recorded outcome has limited scope" });
  });
});
