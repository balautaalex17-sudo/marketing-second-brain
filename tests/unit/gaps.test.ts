import { describe, expect, it } from "vitest";
import { record, type IntelligenceModel } from "@/lib/operator/intelligence";
import {
  gapDecisions,
  gapEvidence,
  gapPriority,
  gapResolutionError,
  gapStatus,
  resolutionEvidence,
} from "@/lib/operator/gaps";
import { researchSample } from "@/lib/research/sample";
import { enrichResearchContext } from "@/lib/research/model";

function fixture() {
  const gap = record({
    id: "gap",
    kind: "gap",
    title: "Will buyers pay?",
    confidence: "Low",
    missing: "Observed price sensitivity",
    priority: "Needs evidence",
    gap: { impact: "High", urgency: "Now" },
    blockedIds: ["decision"],
  });
  const evidence = record({
    id: "evidence",
    kind: "evidence",
    title: "Price test",
    updated: "2026-10-04",
    sourceIds: ["source"],
    evidenceQuality: "Medium",
    confidence: "High",
  });
  const model: IntelligenceModel = {
    businessName: "Disposable fixture",
    sample: true,
    agents: [],
    records: [gap, evidence, record({ id: "decision", kind: "decision", title: "Pricing" })],
    sources: [
      {
        id: "source",
        name: "Dated report",
        kind: "Files",
        status: "Current",
        updated: "2026-10-04",
        icon: "document",
        usedFor: [],
        description: "Fixture",
      },
    ],
    edges: [{ from: evidence.id, to: gap.id, label: "supports" }],
  };
  return { gap, evidence, model };
}
describe("Gap evidence and resolution", () => {
  it("derives critical urgency from linked decisions, impact, confidence and missing evidence", () => {
    const { gap, model } = fixture();
    expect(gapPriority(gap, model)).toBe("Critical blockers");
    gap.confidence = "High";
    expect(gapPriority(gap, model)).toBe("Needs evidence");
    gap.confidence = "Low";
    gap.blockedIds = [];
    expect(gapPriority(gap, model)).toBe("Needs evidence");
  });
  it("does not infer evidence links from shared sources or count unrelated nodes as decisions", () => {
    const { gap, evidence, model } = fixture();
    gap.sourceIds = evidence.sourceIds;
    model.edges = [];
    expect(gapEvidence(gap, model)).toEqual([]);
    gap.blockedIds.push(evidence.id);
    expect(gapDecisions(gap, model).map((entry) => entry.id)).toEqual(["decision"]);
  });
  it("keeps contradictory high-quality evidence distinct from confidence in the conclusion", () => {
    const { gap, evidence, model } = fixture();
    evidence.evidenceQuality = "Strong";
    model.edges[0].label = "contradicts";
    expect(gapStatus(gap, model)).toBe("Conflicting evidence");
    expect(gap.confidence).toBe("Low");
    expect(evidence.evidenceQuality).toBe("Strong");
    expect(
      gapResolutionError(
        gap,
        model,
        "The price test supports the offer.",
        "High",
        [evidence.id],
        true,
      ),
    ).toContain("conflicting");
  });
  it("requires a reviewed conclusion and dated, source-backed evidence rather than completed tasks", () => {
    const { gap, evidence, model } = fixture();
    gap.completed = [0, 1, 2];
    expect(gapStatus(gap, model)).toBe("Needs evidence");
    expect(gapResolutionError(gap, model, "", "High", [evidence.id], true)).toContain("conclusion");
    expect(
      gapResolutionError(
        gap,
        model,
        "The tested offer meets the target.",
        "Low",
        [evidence.id],
        true,
      ),
    ).toContain("confidence");
    expect(
      gapResolutionError(
        gap,
        model,
        "The tested offer meets the target.",
        "High",
        ["unlinked"],
        true,
      ),
    ).toContain("dated evidence");
    expect(
      gapResolutionError(
        gap,
        model,
        "The tested offer meets the target.",
        "High",
        [evidence.id],
        false,
      ),
    ).toContain("Confirm");
    expect(
      gapResolutionError(
        gap,
        model,
        "The tested offer meets the target.",
        "High",
        [evidence.id],
        true,
      ),
    ).toBeNull();
    model.sources[0].status = "Aging";
    expect(resolutionEvidence(gap, model)).toEqual([]);
    model.sources[0].status = "Current";
    evidence.updated = null;
    expect(resolutionEvidence(gap, model)).toEqual([]);
  });
  it("excludes resolved gaps from blocker priority and preserves legacy unknown metadata", () => {
    const { gap, model } = fixture();
    gap.status = "Resolved";
    expect(gapPriority(gap, model)).toBe("Lower priority");
    const legacy = record({ id: "legacy", kind: "gap", title: "Unknown" });
    expect(legacy.confidence).toBe("Not assessed");
    expect(legacy.gap).toBeUndefined();
  });
  it("projects linked research without resolving the gap or duplicating investigations", () => {
    const view = researchSample();
    const question = view.state.cycles[0].research!.find((entry) => entry.kind === "question")!;
    question.evidenceIds = ["g1"];
    question.status = "In progress";
    const model = enrichResearchContext(view.context, view.state);
    const gap = model.records.find((entry) => entry.id === "g1")!;
    expect(gapStatus(gap, model)).toBe("Investigating");
    expect(gap.gap?.investigations).toHaveLength(1);
    const repeated = enrichResearchContext(model, view.state);
    expect(repeated.records.find((entry) => entry.id === "g1")!.gap?.investigations).toHaveLength(
      1,
    );
    expect(gap.status).not.toBe("Resolved");
  });
});
