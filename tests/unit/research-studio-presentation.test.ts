import { describe, expect, it } from "vitest";
import {
  applyProposal,
  generatePlan,
  newInvestigation,
  propose,
  proposalSchema,
  revise,
  type SourceReference,
} from "@/lib/research-studio/model";
import {
  branchReadiness,
  proposalChanges,
  sourceAddress,
} from "@/lib/research-studio/presentation";

function fixture() {
  const item = newInvestigation("Compare enterprise and SMB software buyers");
  item.plan.branches = generatePlan(item);
  return item;
}
function reference(stage: SourceReference["stage"], access = "Public"): SourceReference {
  return {
    id: "source",
    title: "Research notes",
    kind: "URL",
    url: "https://example.com/research",
    stage,
    access,
    type: "Primary",
    publishedAt: "",
    retrievedAt: "",
    freshness: "Not checked",
    excerpt: "",
    content: "",
    size: 0,
    limitations: "Disposable test reference",
  };
}

describe("Research Studio component projections", () => {
  it("checks assigned source categories rather than treating one reference as complete coverage", () => {
    const item = fixture(),
      branch = item.plan.branches[0];
    branch.requiredTypes = ["Primary", "Industry report"];
    item.plan.sources = [reference("Assigned")];
    branch.sourceIds = ["source"];
    expect(branchReadiness(item, branch).missingTypes).toEqual(["Industry report"]);
    expect(branchReadiness(item, branch).requirements[2].status).toBe("Warning");
    branch.requiredTypes = [" primary "];
    expect(branchReadiness(item, branch).requirements[2].status).toBe("Ready");
  });
  it("does not count a planned reference as an assigned or evaluated source", () => {
    const item = fixture(),
      branch = item.plan.branches[0];
    item.plan.sources = [reference("Planned")];
    branch.sourceIds = ["source"];
    const c = branchReadiness(item, branch);
    expect(c.assigned).toHaveLength(0);
    expect(c.lifecycle).toMatchObject({ planned: 1, evaluated: 0 });
    expect(c.requirements[2]).toMatchObject({ status: "Warning", detail: "No sources assigned" });
  });
  it("shows unavailable source access as blocked without inventing evidence", () => {
    const item = fixture(),
      branch = item.plan.branches[0];
    item.plan.sources = [reference("Assigned", "Permission required")];
    branch.sourceIds = ["source"];
    const c = branchReadiness(item, branch);
    expect(c.status).toBe("Blocked");
    expect(c.assigned).toHaveLength(1);
    expect(c.lifecycle.evaluated).toBe(0);
    expect(item.plan.evidence).toEqual([]);
  });
  it("counts blank questions and incomplete rules as configuration gaps", () => {
    const item = fixture(),
      branch = item.plan.branches[0];
    branch.questions[0].text = "";
    branch.contradictions = "";
    branch.methods = [];
    const c = branchReadiness(item, branch);
    expect(c.questionCount).toBe(3);
    expect(c.defined).toBe(2);
    expect(c.missing.map((r) => r.id)).toEqual([
      "questions",
      "methodology",
      "sources",
      "validation",
    ]);
  });
  it("renders the actual split and validation result, preserving the parent and input", () => {
    const item = fixture(),
      branch = item.plan.branches[0];
    const proposal = propose(
      item,
      branch.id,
      "Split enterprise and SMB research and add independent validation",
    )!;
    const original = structuredClone(item),
      changes = proposalChanges(item, proposal)!;
    const applied = applyProposal(item, proposal);
    expect(item).toEqual(original);
    expect(applied.plan.branches.some((b) => b.id === branch.id)).toBe(true);
    expect(changes.filter((c) => c.kind === "added")).toHaveLength(2);
    for (const child of applied.plan.branches.filter((b) => b.parentId === branch.id)) {
      const diff = changes.find((c) => c.title === child.title)!;
      expect(diff.fields.find((f) => f.label === "Primary question")?.after).toBe(child.question);
      expect(diff.fields.find((f) => f.label === "Corroboration")?.after).toBe(child.corroboration);
      expect(diff.fields.every((f) => f.before === null)).toBe(true);
    }
    expect(changes.find((c) => c.title === branch.title)?.fields[0].before).toBe(
      branch.corroboration,
    );
  });
  it("shows a stale proposal against its recorded base while Apply remains blocked", () => {
    const item = fixture(),
      proposal = propose(item, item.plan.branches[0].id, "Add independent validation")!;
    const changed = revise(item, "User validation edit", (next) => {
      next.plan.branches[0].corroboration = "Newer user requirement";
    });
    expect(proposalChanges(changed, proposal)?.[0].fields[0].before).toBe(
      item.plan.branches[0].corroboration,
    );
    expect(() => applyProposal(changed, proposal)).toThrow(/changed after/);
    expect(changed.plan.branches[0].corroboration).toBe("Newer user requirement");
    changed.history = [];
    expect(proposalChanges(changed, proposal)).toBeNull();
  });
  it("does not show a removal for an added question or malformed source URL", () => {
    const item = fixture(),
      proposal = propose(item, item.plan.branches[0].id, "Add question: What affects adoption?")!;
    expect(proposalChanges(item, proposal)?.[0].fields).toEqual([
      { label: "Research question", before: null, after: "What affects adoption?" },
    ]);
    expect(sourceAddress({ ...reference("Planned"), url: "not a url" })).toBe(
      "Source URL needs review",
    );
  });
  it("retains exact proposal receipts after undo history expires and after JSON reload", () => {
    const item = fixture();
    const proposal = propose(
      item,
      item.plan.branches[0].id,
      "Split enterprise and SMB research and add independent validation",
    )!;
    proposal.changes = proposalChanges(item, proposal)!;
    const expected = structuredClone(proposal.changes);
    item.proposals.push(proposal);
    let changed = applyProposal(item, proposal);
    for (let index = 0; index < 55; index++)
      changed = revise(changed, "Later edit", (next) => {
        next.brief.title = `Revision ${index}`;
      });
    expect(changed.history.some((r) => r.number === proposal.baseRevision)).toBe(false);
    const reloaded = proposalSchema.parse(JSON.parse(JSON.stringify(changed.proposals[0])));
    expect(reloaded.status).toBe("Applied");
    expect(proposalChanges(changed, reloaded)).toEqual(expected);
    expect(() => applyProposal(changed, { ...reloaded, status: "Pending" })).toThrow(
      /changed after/,
    );
  });
});
