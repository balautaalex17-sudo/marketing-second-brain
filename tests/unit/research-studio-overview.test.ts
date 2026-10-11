import { describe, expect, it } from "vitest";
import {
  applyProposal,
  emptyWorkspace,
  newInvestigation,
  STORAGE_KEY,
  workspaceSchema,
} from "@/lib/research-studio/model";
import { populateOverview } from "@/lib/research-studio/overview";
import { overviewHref } from "@/lib/research-studio/navigation";
import { planFreshness } from "@/lib/research-studio/brief";
import { selectInbox } from "@/lib/research-studio/activity";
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

describe("Overview research workspace", () => {
  it("populates valid linked planning records with actionable states and no execution or evaluated evidence", () => {
    const workspace = workspaceSchema.parse(populateOverview(emptyWorkspace()));
    expect(workspace.investigations).toHaveLength(4);
    expect(workspace.demoLabel).toBeUndefined();
    expect(workspace.activeId).toBe(workspace.investigations[0].id);
    expect(workspace.investigations.map(planFreshness)).toEqual([
      "current",
      "current",
      "stale",
      "none",
    ]);
    expect(selectInbox(workspace).map((item) => item.state)).toEqual(
      expect.arrayContaining(["Blocked", "Needs input", "Ready for review"]),
    );
    for (const item of workspace.investigations) {
      expect(item.runs).toEqual([]);
      expect(item.plan.evidence).toEqual([]);
      expect(item.messages).toEqual([]);
      for (const branch of item.plan.branches)
        for (const sourceId of branch.sourceIds)
          expect(item.plan.sources.some((source) => source.id === sourceId)).toBe(true);
    }
    const adoption = workspace.investigations[1];
    expect(() => applyProposal(adoption, adoption.proposals[0])).not.toThrow();
  });

  it("preserves existing records, active selection and preferences without mutating the input", () => {
    const current = emptyWorkspace();
    const existing = newInvestigation("Keep my current investigation");
    current.investigations.push(existing);
    current.activeId = existing.id;
    current.preferences.pinned = true;
    const before = structuredClone(current);
    const next = populateOverview(current);
    expect(current).toEqual(before);
    expect(next.investigations[0]).toEqual(existing);
    expect(next.investigations).toHaveLength(5);
    expect(next.activeId).toBe(existing.id);
    expect(next.preferences).toEqual(current.preferences);
  });

  it("initializes once across reload and preserves an intentionally emptied workspace", () => {
    const storage = new MemoryStorage();
    const first = new StudioStore();
    first.hydrate(storage);
    first.initializeOverview();
    const ids = first.getSnapshot().workspace.investigations.map((item) => item.id);
    const second = new StudioStore();
    second.hydrate(storage);
    second.initializeOverview();
    expect(second.getSnapshot().workspace.investigations.map((item) => item.id)).toEqual(ids);
    second.commit({ ...second.getSnapshot().workspace, investigations: [], activeId: "" });
    const third = new StudioStore();
    third.hydrate(storage);
    third.initializeOverview();
    expect(third.getSnapshot().workspace.investigations).toEqual([]);
  });

  it("preserves unreadable storage and retains one recoverable initialization after a save failure", () => {
    const corrupt = new MemoryStorage();
    corrupt.setItem(STORAGE_KEY, "preserve this unreadable record");
    const blocked = new StudioStore();
    blocked.hydrate(corrupt);
    blocked.initializeOverview();
    expect(corrupt.getItem(STORAGE_KEY)).toBe("preserve this unreadable record");
    expect(blocked.getSnapshot().workspace.investigations).toEqual([]);

    const storage = new MemoryStorage();
    storage.fail = true;
    const store = new StudioStore();
    store.hydrate(storage);
    store.initializeOverview();
    expect(store.getSnapshot().saved).toBe(false);
    expect(store.getSnapshot().workspace.investigations).toHaveLength(4);
    store.initializeOverview();
    expect(store.getSnapshot().workspace.investigations).toHaveLength(4);
    storage.fail = false;
    store.commit(store.getSnapshot().workspace);
    expect(store.getSnapshot().saved).toBe(true);
    const restored = new StudioStore();
    restored.hydrate(storage);
    restored.initializeOverview();
    expect(restored.getSnapshot().workspace.investigations).toHaveLength(4);
  });

  it("keeps the existing workspace within its record capacity", () => {
    const current = emptyWorkspace();
    current.investigations = Array.from({ length: 198 }, () =>
      newInvestigation("Existing research"),
    );
    const next = workspaceSchema.parse(populateOverview(current));
    expect(next.investigations).toHaveLength(200);
    expect(next.investigations.slice(0, 198)).toEqual(current.investigations);
  });

  it("forwards exact investigation/view parameters and repeated values from old addresses", () => {
    const href = overviewHref({
      id: "a/b & c",
      view: "Research Plan",
      source: ["first", "second"],
      missing: undefined,
    });
    const url = new URL(href, "http://localhost");
    expect(url.pathname).toBe("/preview/overview");
    expect(url.searchParams.get("id")).toBe("a/b & c");
    expect(url.searchParams.get("view")).toBe("Research Plan");
    expect(url.searchParams.getAll("source")).toEqual(["first", "second"]);
    expect(overviewHref({})).toBe("/preview/overview");
  });
});
