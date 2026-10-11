import { describe, expect, it } from "vitest";
import {
  emptyWorkspace,
  generatePlan,
  newInvestigation,
  revise,
  snapshot,
  type SourceReference,
} from "@/lib/research-studio/model";
import { selectContinuityRequests, recordSourceAccess } from "@/lib/research-studio/continuity";
import {
  activitySummary,
  activityReceipt,
  canUndoActivity,
  undoActivityChange,
  fieldError,
  requirementSuggestions,
} from "@/lib/research-studio/activity-editing";
import { updateSourceAssessment } from "@/lib/research-studio/source-assessment";

function fixture() {
  const source: SourceReference = {
    id: "shared",
    title: "Procurement requirements",
    kind: "Document",
    type: "Primary research",
    stage: "Assigned",
    access: "Restricted",
    url: "",
    fileKey: "immutable-key",
    publishedAt: "",
    retrievedAt: "",
    freshness: "Not checked",
    excerpt: "",
    content: "",
    size: 0,
    limitations: "Isolated fixture",
  };
  const workspace = emptyWorkspace();
  workspace.overviewInitialized = true;
  workspace.investigations = ["Buyer landscape", "Enterprise adoption"].map((title) => {
    const item = newInvestigation(title);
    item.protocol.population = "Enterprise software buyers";
    item.plan.branches = generatePlan(item);
    item.plan.sources = [structuredClone(source)];
    item.plan.branches.forEach((b) => {
      b.sourceIds = [source.id];
      b.requiredTypes = [source.type];
    });
    return item;
  });
  workspace.activeId = workspace.investigations[0].id;
  return workspace;
}
describe("Research Activity edits", () => {
  it("counts affected investigations rather than repeated blocked source requests", () => {
    const workspace = fixture();
    expect(activitySummary(workspace)).toBe("2 blocked investigations");
    workspace.investigations[1].protocol.population = "";
    expect(activitySummary(workspace)).toBe("2 blocked investigations · 1 request needs input");
    expect(activitySummary(emptyWorkspace())).toBe("No outstanding research requirements");
  });
  it("uses only saved context for suggestions, with attribution and no duplicates", () => {
    const workspace = fixture();
    const item = workspace.investigations[0];
    item.protocol.population = "";
    item.protocol.segments = ["Public sector buyers", "Public sector buyers", ""];
    const request = selectContinuityRequests(workspace).find((r) => r.kind === "population")!;
    expect(requirementSuggestions(request, item, workspace)).toEqual([
      { value: "Public sector buyers", origin: "Saved segment" },
      { value: "Enterprise software buyers", origin: "Enterprise adoption" },
    ]);
  });
  it("rejects blank and oversized values while allowing optional fields to be cleared", () => {
    expect(fieldError("  ", "Target population")).toContain("before saving");
    expect(fieldError("x".repeat(3001), "Target population")).toContain("3,000");
    expect(fieldError(" Buyers ", "Target population")).toBe("");
    expect(fieldError("", "Exclusions", false)).toBe("");
  });
  it("undoes a shared source assessment atomically, retains checkpoints and never retrieves material", () => {
    const workspace = fixture();
    const request = selectContinuityRequests(workspace)[0];
    const changed = recordSourceAccess(workspace, request.id, "Public");
    const receipt = activityReceipt(
      changed,
      changed.investigations.map((i) => i.id),
    );
    expect(canUndoActivity(changed, receipt)).toBe(true);
    const undone = undoActivityChange(changed, receipt);
    undone.investigations.forEach((item, index) => {
      expect(snapshot(item)).toEqual(snapshot(workspace.investigations[index]));
      expect(item.history.at(-1)?.snapshot).toEqual(snapshot(changed.investigations[index]));
    });
    expect(selectContinuityRequests(undone)).toHaveLength(1);
    expect(
      changed.investigations.every(
        (i) =>
          i.plan.sources[0].stage === "Assigned" &&
          !i.plan.sources[0].content &&
          !i.plan.sources[0].retrievedAt,
      ),
    ).toBe(true);
  });
  it("refuses the entire Undo if any affected investigation has a later edit", () => {
    const workspace = fixture();
    const changed = recordSourceAccess(
      workspace,
      selectContinuityRequests(workspace)[0].id,
      "Public",
    );
    const receipt = activityReceipt(
      changed,
      changed.investigations.map((i) => i.id),
    );
    changed.investigations[1] = revise(changed.investigations[1], "Newer edit", (draft) => {
      draft.protocol.population = "Newer scope";
    });
    const before = structuredClone(changed);
    expect(canUndoActivity(changed, receipt)).toBe(false);
    expect(() => undoActivityChange(changed, receipt)).toThrow("changed after this save");
    expect(changed).toEqual(before);
  });
  it("allows the inspected source to be marked inaccessible again after its request resolved", () => {
    const workspace = fixture();
    const request = selectContinuityRequests(workspace)[0];
    const available = updateSourceAssessment(workspace, request, "Public");
    expect(selectContinuityRequests(available)).toEqual([]);
    const restricted = updateSourceAssessment(available, request, "Restricted");
    expect(restricted.investigations.every((i) => i.plan.sources[0].access === "Restricted")).toBe(
      true,
    );
    expect(selectContinuityRequests(restricted)).toHaveLength(1);
    expect(() => updateSourceAssessment(available, request, "Unlocked by AI")).toThrow("existing");
  });
  it("does not resurrect a deleted source from an inspector snapshot", () => {
    const workspace = fixture();
    const request = selectContinuityRequests(workspace)[0];
    const available = updateSourceAssessment(workspace, request, "Public");
    available.investigations[1].plan.sources = [];
    expect(() => updateSourceAssessment(available, request, "Restricted")).toThrow(
      "relationship changed",
    );
  });
});
