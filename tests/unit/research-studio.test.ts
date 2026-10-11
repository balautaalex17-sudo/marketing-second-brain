import { describe, expect, it } from "vitest";
import {
  applyProposal,
  briefObjective,
  coverage,
  deleteBranch,
  generatePlan,
  hasCycle,
  newInvestigation,
  preflight,
  propose,
  revise,
  STORAGE_KEY,
  validatePlan,
  workspaceSchema,
} from "@/lib/research-studio/model";
import { importText, migrateLegacyDraft } from "@/lib/research-studio/migration";
import { StudioStore } from "@/lib/research-studio/store";
class MemoryStorage implements Storage {
  data = new Map<string, string>();
  fail = false;
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    if (this.fail) throw Error("Quota exceeded");
    this.data.set(key, value);
  }
}
function fixture() {
  const item = newInvestigation("Compare enterprise and SMB demand for research software");
  item.plan.branches = generatePlan(item);
  return item;
}
describe("Research Studio domain", () => {
  it("derives the objective from the first body paragraph without duplicating the brief editor", () => {
    expect(
      briefObjective([
        { type: "h2", children: [{ text: "Research objective" }] },
        {
          type: "p",
          children: [
            { text: "Compare " },
            { type: "mention", value: "Buyer research", children: [{ text: "" }] },
          ],
        },
        { type: "p", children: [{ text: "Keep the background in the full document." }] },
      ]),
    ).toBe("Compare Buyer research");
    expect(briefObjective([{ type: "p", children: [{ text: " " }] }])).toBe("");
  });
  it("separates configured validation from evidence evaluation and explains missing scope", () => {
    const item = fixture();
    const checks = preflight(item);
    expect(checks.find((c) => c.title === "Validation configured")?.status).toBe("Ready");
    expect(checks.find((c) => c.title === "Evidence validated")?.status).toBe("Warning");
    expect(checks.find((c) => c.title === "Scope & resources")).toMatchObject({
      status: "Warning",
      target: "st-protocol-scope",
    });
    expect(checks.find((c) => c.title === "Scope & resources")?.detail).toContain(
      "Target population is not defined",
    );
    item.plan.branches[0].contradictions = "";
    expect(preflight(item).find((c) => c.title === "Validation configured")?.status).toBe(
      "Warning",
    );
  });
  it("generates editable plans without claiming collected sources or findings", () => {
    const item = fixture();
    expect(item.plan.branches).toHaveLength(3);
    expect(item.plan.sources).toEqual([]);
    expect(item.plan.evidence).toEqual([]);
    expect(item.runs).toEqual([]);
    expect(preflight(item).find((c) => c.title === "Exact-plan execution")?.status).toBe("Blocked");
  });
  it("detects multi-hop cycles and rejects mutations atomically", () => {
    const item = fixture(),
      [a, b, c] = item.plan.branches;
    b.prerequisites = [a.id];
    c.prerequisites = [b.id];
    expect(hasCycle(item.plan.branches, a.id, c.id)).toBe(true);
    expect(() =>
      revise(item, "cycle", (next) => {
        next.plan.branches[0].prerequisites = [c.id];
      }),
    ).toThrow(/cycle/);
    expect(a.prerequisites).toEqual([]);
  });
  it("rejects a hierarchy cycle even without dependency edges", () => {
    const item = fixture();
    item.plan.branches[0].parentId = item.plan.branches[1].id;
    item.plan.branches[1].parentId = item.plan.branches[0].id;
    expect(() => validatePlan(item.plan)).toThrow(/contain itself/);
  });
  it("previews without mutation, applies a typed split and propagates validation", () => {
    const item = fixture(),
      before = structuredClone(item);
    const proposal = propose(
      item,
      item.plan.branches[0].id,
      "Split this branch into enterprise and SMB research and add independent validation.",
    )!;
    expect(item).toEqual(before);
    item.proposals.push(proposal);
    const changed = applyProposal(item, proposal);
    expect(changed.plan.branches).toHaveLength(5);
    expect(changed.plan.branches.filter((b) => b.parentId)).toHaveLength(2);
    expect(changed.plan.branches.at(-1)?.corroboration).toContain("independent primary");
    expect(changed.proposals[0].status).toBe("Applied");
    expect(item.plan.branches).toHaveLength(3);
  });
  it("protects newer edits against stale proposals", () => {
    const item = fixture(),
      proposal = propose(item, item.plan.branches[0].id, "Add independent validation")!;
    const edited = revise(item, "edit", (next) => {
      next.plan.branches[0].question = "New question";
    });
    expect(() => applyProposal(edited, proposal)).toThrow(/changed after/);
    expect(edited.plan.branches[0].question).toBe("New question");
  });
  it("rejects arbitrary operation payloads", () => {
    const item = fixture();
    expect(() =>
      applyProposal(item, { operations: [{ kind: "execute", code: "delete all" }] }),
    ).toThrow();
  });
  it("distinguishes planned, assigned, retrieved and evaluated references", () => {
    const item = fixture();
    const stages = ["Planned", "Assigned", "Retrieved", "Evaluated"] as const;
    item.plan.sources = stages.map((stage, index) => ({
      id: String(index),
      title: stage,
      kind: "URL",
      stage,
      url: "https://example.com",
      type: "Primary",
      publishedAt: "",
      retrievedAt: "",
      freshness: "Not checked",
      access: "Public",
      excerpt: "",
      content: "",
      size: 0,
      limitations: "Fixture",
    }));
    item.plan.branches[0].sourceIds = stages.map((_, i) => String(i));
    expect(coverage(item, item.plan.branches[0])).toMatchObject({
      planned: 1,
      assigned: 1,
      retrieved: 2,
      evaluated: 1,
    });
  });
  it("safe deletion removes dependent links and descendants but preserves evidence", () => {
    const item = fixture(),
      [a, b] = item.plan.branches;
    b.prerequisites = [a.id];
    item.plan.branches[2].parentId = a.id;
    deleteBranch(item, a.id);
    expect(item.plan.branches).toHaveLength(1);
    expect(item.plan.branches[0].prerequisites).toEqual([]);
    item.plan.evidence.push({
      id: "e",
      sourceId: "s",
      branchId: b.id,
      statement: "Verified fixture",
      classification: "Supported",
      evaluatedAt: "2026-10-09",
    });
    expect(() => deleteBranch(item, b.id)).toThrow(/evidence/);
  });
});
describe("Research Studio migration and persistence", () => {
  it("migrates real legacy fields and archives simulated execution", () => {
    const raw = {
      id: "old",
      objective: "Legacy question",
      depth: "deep",
      config: {
        geography: "Romania",
        audience: "Founders",
        corroboration: "Three independent studies",
      },
      plan: {
        branches: [
          {
            id: "b",
            domain: "Market",
            question: "What changed?",
            subquestions: ["Who?"],
            dependencies: ["old-context"],
            sourceIds: ["missing-source"],
          },
        ],
      },
      studio: { messages: [{ role: "user", text: "Keep me" }] },
      launchedId: "simulated",
      changes: [{ pending: true }],
    };
    const item = migrateLegacyDraft(raw);
    expect(item.protocol.geography).toBe("Romania");
    expect(item.protocol.depth).toBe("Deep");
    expect(item.plan.branches[0].dependencyNotes).toContain("old-context");
    expect(item.plan.sources[0].stage).toBe("Assigned");
    expect(item.runs[0].status).toBe("Archived preview");
    expect(item.legacy).toEqual(raw);
    expect(item.messages[0].text).toBe("Keep me");
    expect(item.messages[0].attachmentIds).toEqual([]);
    expect(item.chatDraft).toEqual({ prompt: "", context: "selected", attachmentIds: [] });
  });
  it("verifies backups before automatic migration and leaves originals intact", () => {
    const storage = new MemoryStorage(),
      raw = JSON.stringify({
        version: 3,
        draft: { id: "legacy", objective: "Saved question", config: {}, plan: null },
      });
    storage.setItem("second-brain-overview-studio-v3", raw);
    const store = new StudioStore();
    store.hydrate(storage);
    expect(store.getSnapshot().workspace.investigations[0].brief.objective).toBe("Saved question");
    expect(storage.getItem("second-brain-overview-studio-v3")).toBe(raw);
    expect(storage.getItem(`${STORAGE_KEY}:legacy-backup:second-brain-overview-studio-v3`)).toBe(
      raw,
    );
  });
  it("never overwrites corrupt or future state", () => {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, '{"schemaVersion":99}');
    const store = new StudioStore();
    store.hydrate(storage);
    store.create("New");
    expect(storage.getItem(STORAGE_KEY)).toBe('{"schemaVersion":99}');
    expect(store.getSnapshot().error).toContain("preserve");
  });
  it("retains unsaved edits on quota failure and retries successfully", () => {
    const storage = new MemoryStorage(),
      store = new StudioStore();
    store.hydrate(storage);
    const id = store.create("Question");
    storage.fail = true;
    store.change(id, "edit", (next) => {
      next.brief.objective = "Unsaved edits";
    });
    expect(store.getSnapshot().saved).toBe(false);
    expect(store.getSnapshot().workspace.investigations[0].brief.objective).toBe("Unsaved edits");
    storage.fail = false;
    store.commit(store.getSnapshot().workspace);
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).investigations[0].brief.objective).toBe(
      "Unsaved edits",
    );
  });
  it("restores drafts, undo, redo and increasing revisions", () => {
    const storage = new MemoryStorage(),
      store = new StudioStore();
    store.hydrate(storage);
    const id = store.create("Question");
    store.change(id, "change", (next) => {
      next.brief.objective = "Edited";
    });
    store.undo(id);
    expect(store.getSnapshot().workspace.investigations[0].brief.objective).toBe("Question");
    store.undo(id, true);
    expect(store.getSnapshot().workspace.investigations[0].brief.objective).toBe("Edited");
    const restored = new StudioStore();
    restored.hydrate(storage);
    expect(restored.getSnapshot().workspace.investigations[0].revision).toBe(3);
    expect(workspaceSchema.safeParse(restored.getSnapshot().workspace).success).toBe(true);
  });
  it("blocks another tab from overwriting newer saved edits", () => {
    const storage = new MemoryStorage(),
      a = new StudioStore(),
      b = new StudioStore();
    a.hydrate(storage);
    const id = a.create("Question");
    b.hydrate(storage);
    a.change(id, "A edit", (next) => {
      next.brief.objective = "From tab A";
    });
    b.change(id, "B edit", (next) => {
      next.brief.objective = "From tab B";
    });
    expect(b.getSnapshot().conflict).toBe(true);
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).investigations[0].brief.objective).toBe(
      "From tab A",
    );
  });
  it("imports a duplicate as a copy, never overwrites an existing investigation", () => {
    const storage = new MemoryStorage(),
      store = new StudioStore();
    store.hydrate(storage);
    store.create("Keep original");
    const raw = JSON.stringify(store.getSnapshot().workspace);
    store.merge(raw);
    expect(store.getSnapshot().workspace.investigations).toHaveLength(2);
    expect(new Set(store.getSnapshot().workspace.investigations.map((i) => i.id)).size).toBe(2);
    expect(() => importText('{"schemaVersion":2}')).toThrow(/Unsupported/);
  });
});
