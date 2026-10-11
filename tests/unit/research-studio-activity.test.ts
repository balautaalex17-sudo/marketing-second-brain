import { describe, expect, it } from "vitest";
import {
  emptyWorkspace,
  generatePlan,
  newInvestigation,
  propose,
  revise,
  STORAGE_KEY,
  workspaceSchema,
} from "@/lib/research-studio/model";
import { StudioStore } from "@/lib/research-studio/store";
import { migrateLegacyDraft } from "@/lib/research-studio/migration";
import {
  defaultHistoryFilters,
  filterInvestigations,
  groupActivity,
  investigationActivity,
  investigationInbox,
  selectActivity,
  selectInbox,
  selectInvestigations,
  timestamp,
} from "@/lib/research-studio/activity";

class DisposableStorage implements Storage {
  data = new Map<string, string>();
  fail = false;
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  key(index: number) {
    return [...this.data.keys()][index] || null;
  }
  getItem(key: string) {
    return this.data.get(key) || null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    if (this.fail) throw Error("Quota exceeded");
    this.data.set(key, value);
  }
}
const planned = (title = "Buyer landscape") => {
  const item = newInvestigation(title);
  item.protocol.population = "Enterprise buyers";
  item.plan.branches = generatePlan(item);
  return item;
};
describe("Research attention conditions", () => {
  it("computes complete outstanding counts before preview truncation", () => {
    const workspace = emptyWorkspace();
    workspace.investigations = Array.from({ length: 6 }, () => newInvestigation());
    expect(selectInbox(workspace)).toHaveLength(12);
    expect(selectInbox(workspace).every((i) => i.state === "Needs input")).toBe(true);
  });
  it("clears scope and objective only when the stored inputs are provided", () => {
    const item = newInvestigation();
    expect(investigationInbox(item)).toHaveLength(2);
    item.brief.objective = "Investigate buyers";
    item.protocol.population = "SMB buyers";
    expect(investigationInbox(item)).toHaveLength(0);
  });
  it("points at the exact missing question and validation requirement", () => {
    const item = planned(),
      branch = item.plan.branches[1];
    branch.question = "";
    branch.quality = "";
    expect(
      investigationInbox(item)
        .filter((i) => i.target.objectId === branch.id)
        .map((i) => i.target.focus),
    ).toEqual(["questions", "validation"]);
  });
  it("flags only assigned required source access, with no imagined retrieval failure", () => {
    const item = planned();
    item.plan.sources.push({
      id: "required-source",
      title: "Industry report",
      kind: "URL",
      stage: "Planned",
      url: "https://example.com",
      type: "Independent reports",
      publishedAt: "",
      retrievedAt: "",
      freshness: "Not checked",
      access: "Restricted",
      excerpt: "",
      size: 0,
      content: "",
      limitations: "",
    });
    expect(investigationInbox(item)).toHaveLength(0);
    item.plan.branches[1].sourceIds = ["required-source"];
    const blocker = investigationInbox(item)[0];
    expect(blocker).toMatchObject({
      state: "Blocked",
      target: { investigationId: item.id, view: "Sources", objectId: "required-source" },
    });
    item.plan.sources[0].access = "Permission required";
    expect(investigationInbox(item)[0]).toMatchObject({
      state: "Needs input",
      context: "Awaiting source access",
    });
    item.plan.sources[0].access = "Public";
    expect(investigationInbox(item)).toHaveLength(0);
  });
  it("keeps unreviewed proposals actionable and distinguishes stale revisions", () => {
    const item = planned(),
      branch = item.plan.branches[0],
      proposal = propose(item, branch.id, "Add question: Who signs off?")!;
    item.proposals.push(proposal);
    expect(investigationInbox(item)[0]).toMatchObject({
      state: "Ready for review",
      target: { objectId: branch.id, proposalId: proposal.id },
    });
    item.revision++;
    expect(investigationInbox(item)[0]).toMatchObject({
      state: "Needs input",
      title: "Refresh planning proposal",
    });
    item.proposals[0].status = "Rejected";
    expect(investigationInbox(item)).toHaveLength(0);
  });
});
describe("Durable research audit", () => {
  it("records actual changes with stable IDs, affected objects and before revisions", () => {
    const item = newInvestigation("Buyer research"),
      edited = revise(item, "Edit", (next) => {
        next.brief.objective = "Revised objective";
      });
    expect(edited.activity.at(-1)).toMatchObject({
      kind: "objective.edited",
      revision: 1,
      fromRevision: 0,
      changes: [{ field: "Objective", before: "Buyer research", after: "Revised objective" }],
    });
    expect(edited.activity.at(-1)?.checkpointId).toBe(edited.history[0].id);
    expect(new Set(edited.activity.map((e) => e.id)).size).toBe(2);
  });
  it("groups consecutive keystrokes without losing the original before-value", () => {
    const item = newInvestigation("Original");
    const first = revise(item, "Typing", (n) => {
      n.brief.objective = "A";
    });
    const second = revise(first, "Typing", (n) => {
      n.brief.objective = "AB";
    });
    expect(second.activity.filter((e) => e.kind === "objective.edited")).toHaveLength(1);
    expect(second.activity.at(-1)).toMatchObject({
      id: first.activity.at(-1)!.id,
      fromRevision: 0,
      revision: 2,
      changes: [{ field: "Objective", before: "Original", after: "AB" }],
    });
  });
  it("records source requirements and branch creation without approval or execution", () => {
    const item = planned(),
      edited = revise(item, "Source types", (next) => {
        next.plan.branches[0].requiredTypes = ["Interviews"];
      });
    expect(edited.activity.at(-1)).toMatchObject({
      kind: "source.requirement",
      objectId: item.plan.branches[0].id,
    });
    const generated = revise(newInvestigation("Research"), "Generate", (next) => {
      next.plan.branches = generatePlan(next);
    });
    expect(generated.activity.filter((e) => e.kind === "branch.created")).toHaveLength(3);
    expect(
      generated.activity.some((e) => /started|completed|approved|retrieved/i.test(e.title)),
    ).toBe(false);
  });
  it("persists an explicit neutral plan-save event and survives reload", () => {
    const storage = new DisposableStorage(),
      store = new StudioStore();
    store.hydrate(storage);
    const id = store.create("Save fixture");
    store.change(id, "Generate", (next) => {
      next.plan.branches = generatePlan(next);
    });
    expect(store.savePlan(id)).toBe(true);
    const reloaded = new StudioStore();
    reloaded.hydrate(storage);
    const item = reloaded.getSnapshot().workspace.investigations[0];
    expect(item.savedPlanAt).not.toBeNull();
    expect(item.activity.at(-1)).toMatchObject({
      kind: "plan.saved",
      title: "Plan saved",
      revision: 2,
    });
    expect(selectInvestigations(reloaded.getSnapshot().workspace)[0].state).toBe("Saved plan");
  });
  it("preserves audit when the undo history reaches its limit and on undo/redo", () => {
    const storage = new DisposableStorage(),
      store = new StudioStore();
    store.hydrate(storage);
    const id = store.create("Audit retention");
    for (let i = 0; i < 55; i++)
      store.change(id, "Scope", (n) => {
        n.protocol.population = String(i);
      });
    const before = store.getSnapshot().workspace.investigations[0];
    expect(before.history).toHaveLength(50);
    expect(before.activity[0].kind).toBe("investigation.created");
    store.undo(id);
    store.undo(id, true);
    expect(
      store
        .getSnapshot()
        .workspace.investigations[0].activity.slice(-2)
        .map((e) => e.title),
    ).toEqual(["Change undone", "Change redone"]);
  });
  it("records pending Copilot proposals saved without an editor revision", () => {
    const storage = new DisposableStorage(),
      store = new StudioStore();
    store.hydrate(storage);
    const id = store.create("Proposal");
    store.change(id, "Generate", (n) => {
      n.plan.branches = generatePlan(n);
      n.protocol.population = "Customers";
    });
    const workspace = structuredClone(store.getSnapshot().workspace),
      item = workspace.investigations[0];
    item.proposals.push(propose(item, item.plan.branches[0].id, "Add question: Who pays?")!);
    store.commit(workspace);
    expect(store.getSnapshot().workspace.investigations[0].activity.at(-1)?.kind).toBe(
      "proposal.ready",
    );
    expect(selectInbox(store.getSnapshot().workspace)[0].state).toBe("Ready for review");
  });
  it("does not log preferences, chat typing, or ordinary autosave", () => {
    const storage = new DisposableStorage(),
      store = new StudioStore();
    store.hydrate(storage);
    const id = store.create("No noise");
    const workspace = structuredClone(store.getSnapshot().workspace);
    workspace.investigations[0].chatDraft.prompt = "Draft text";
    store.commit(workspace);
    store.preferences({ selectedId: "branch" });
    store.select(id);
    expect(store.getSnapshot().workspace.investigations[0].activity).toHaveLength(1);
  });
  it("marks failed saves as unsaved and records one event on retry", () => {
    const storage = new DisposableStorage(),
      store = new StudioStore();
    store.hydrate(storage);
    const id = store.create("Quota");
    storage.fail = true;
    store.change(id, "Population", (item) => {
      item.protocol.population = "Buyers";
    });
    expect(store.savePlan(id)).toBe(false);
    expect(store.getSnapshot().saved).toBe(false);
    const failed = store.getSnapshot().workspace.investigations[0];
    expect(failed.protocol.population).toBe("Buyers");
    expect(failed.savedPlanAt).toBeNull();
    expect(failed.activity.some((e) => e.kind === "plan.saved")).toBe(false);
    storage.fail = false;
    store.commit(store.getSnapshot().workspace);
    expect(store.savePlan(id)).toBe(true);
    const stored = JSON.parse(storage.getItem(STORAGE_KEY)!);
    expect(
      stored.investigations[0].activity.filter((e: { kind: string }) => e.kind === "plan.saved"),
    ).toHaveLength(1);
  });
  it("does not record a save when another tab has changed the workspace", () => {
    const storage = new DisposableStorage(),
      store = new StudioStore();
    store.hydrate(storage);
    const id = store.create("Local draft");
    const external = JSON.parse(storage.getItem(STORAGE_KEY)!);
    external.investigations[0].brief.title = "Other tab's draft";
    storage.setItem(STORAGE_KEY, JSON.stringify(external));
    expect(store.savePlan(id)).toBe(false);
    expect(store.getSnapshot().conflict).toBe(true);
    expect(store.getSnapshot().workspace.investigations[0].brief.title).toBe("Local draft");
    expect(
      store.getSnapshot().workspace.investigations[0].activity.some((e) => e.kind === "plan.saved"),
    ).toBe(false);
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).investigations[0].brief.title).toBe(
      "Other tab's draft",
    );
  });
  it("retains old workspaces without inventing creation or execution dates", () => {
    const workspace = emptyWorkspace(),
      item = planned();
    const old = JSON.parse(JSON.stringify(item));
    delete old.createdAt;
    delete old.savedPlanAt;
    delete old.activity;
    workspace.investigations = [old];
    const parsed = workspaceSchema.parse(workspace).investigations[0];
    expect(parsed.createdAt).toBeNull();
    expect(parsed.activity).toEqual([]);
    expect(investigationActivity(parsed)[0]).toMatchObject({
      title: "Local research record updated",
      reconstructed: true,
    });
    const legacy = migrateLegacyDraft({
      title: "Imported",
      objective: "Historic",
      status: "running",
    });
    expect(legacy.createdAt).toBeNull();
    expect(investigationActivity(legacy)).toHaveLength(0);
    expect(legacy.runs[0].status).toBe("Archived preview");
  });
});
describe("Research history selectors", () => {
  const workspace = emptyWorkspace();
  workspace.investigations = [
    planned("Enterprise adoption"),
    newInvestigation("Customer interviews"),
  ];
  workspace.investigations[0].createdAt = "2026-10-08T09:00:00Z";
  workspace.investigations[0].updatedAt = "2026-10-10T09:00:00Z";
  workspace.investigations[1].createdAt = "2026-10-09T09:00:00Z";
  workspace.investigations[1].updatedAt = "2026-10-09T09:00:00Z";
  it("searches title, scope, type and latest meaningful events", () => {
    const records = selectInvestigations(workspace);
    expect(
      filterInvestigations(records, { ...defaultHistoryFilters, query: "enterprise" }),
    ).toHaveLength(1);
    expect(
      filterInvestigations(records, { ...defaultHistoryFilters, query: "draft created" }),
    ).toHaveLength(2);
    expect(
      filterInvestigations(records, { ...defaultHistoryFilters, query: "no match" }),
    ).toHaveLength(0);
  });
  it("keeps saved-plan phase separate from attention and imaginary running states", () => {
    const records = selectInvestigations(workspace);
    expect(
      filterInvestigations(records, { ...defaultHistoryFilters, state: "Drafts" })[0].title,
    ).toBe("Customer interviews");
    expect(
      filterInvestigations(records, { ...defaultHistoryFilters, state: "Saved plans" }),
    ).toHaveLength(1);
    expect(
      filterInvestigations(records, { ...defaultHistoryFilters, state: "Needs input" }),
    ).toHaveLength(1);
    expect(
      filterInvestigations(records, { ...defaultHistoryFilters, state: "Running" }),
    ).toHaveLength(0);
  });
  it("applies scope, type and inclusive dates and sorts creation independently", () => {
    const records = selectInvestigations(workspace);
    expect(
      filterInvestigations(records, {
        ...defaultHistoryFilters,
        scope: records[0].scope,
        type: "Exploratory",
        from: "2026-10-10",
        to: "2026-10-10",
      }),
    ).toHaveLength(1);
    expect(
      filterInvestigations(records, { ...defaultHistoryFilters, sort: "updated-desc" })[0].title,
    ).toBe("Enterprise adoption");
    expect(
      filterInvestigations(records, { ...defaultHistoryFilters, sort: "created-desc" })[0].title,
    ).toBe("Customer interviews");
    expect(
      filterInvestigations(records, { ...defaultHistoryFilters, sort: "created-asc" })[0].title,
    ).toBe("Enterprise adoption");
  });
  it("groups timestamps by localized calendar day and keeps actual chronological order", () => {
    const item = newInvestigation("Date fixture");
    item.activity[0].at = "2026-10-09T21:30:00Z";
    const events = investigationActivity(item);
    expect(
      groupActivity(events, new Date("2026-10-10T10:00:00Z"), "Europe/Bucharest")[0].label,
    ).toBe("Today");
    expect(timestamp(events[0].at, false, "Europe/Bucharest")).toContain("00:30");
    expect(
      selectActivity(workspace).every(
        (e, index, all) => !index || Date.parse(all[index - 1].at) >= Date.parse(e.at),
      ),
    ).toBe(true);
    expect(timestamp(null)).toBe("Not recorded");
  });
  it("uses the displayed calendar day across daylight-saving changes", () => {
    const item = newInvestigation("Timezone fixture");
    item.activity[0].at = "2026-03-08T12:00:00Z";
    expect(
      groupActivity(
        investigationActivity(item),
        new Date("2026-03-09T04:30:00Z"),
        "America/New_York",
      )[0].label,
    ).toBe("Yesterday");
  });
});
