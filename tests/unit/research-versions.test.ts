import { describe, it, expect } from "vitest";
import { StudioStore } from "@/lib/research-studio/store";
import {
  emptyWorkspace,
  newInvestigation,
  revise,
  snapshot,
  STORAGE_KEY,
} from "@/lib/research-studio/model";
import { researchDiff, validatedRevision, savedVersions } from "@/lib/research-studio/versions";

function setup() {
  const initial = newInvestigation("Understand buyers");
  const item = revise(initial, "Specify scope", (next) => {
    next.protocol.population = "Enterprise buyers";
    next.protocol.exclusions = "Consumer tools";
  });
  const w = emptyWorkspace();
  w.overviewInitialized = true;
  w.activeId = item.id;
  w.investigations = [item];
  const data = new Map([[STORAGE_KEY, JSON.stringify(w)]]);
  const storage = {
    getItem: (k: string) => data.get(k) || null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
  } as Storage;
  const store = new StudioStore();
  store.hydrate(storage);
  return { store, storage, item, initial };
}
describe("Research version restoration", () => {
  it("checkpoints newer work, persists restoration, and safely undoes it", () => {
    const { store, storage, item, initial } = setup();
    const revision = store.restoreRevision(item.id, item.history[0].id, item.revision);
    const restored = store.getSnapshot().workspace.investigations[0];
    expect(snapshot(restored)).toEqual(snapshot(initial));
    expect(restored.history.at(-1)?.snapshot).toEqual(snapshot(item));
    expect(revision).toBe(item.revision + 1);
    const reopened = new StudioStore();
    reopened.hydrate(storage);
    expect(snapshot(reopened.getSnapshot().workspace.investigations[0])).toEqual(snapshot(initial));
    store.undo(item.id);
    expect(snapshot(store.getSnapshot().workspace.investigations[0])).toEqual(snapshot(item));
  });
  it("rejects stale confirmation without changing current work", () => {
    const { store, item } = setup();
    store.change(item.id, "New work", (next) => {
      next.protocol.population = "Newer population";
    });
    expect(() => store.restoreRevision(item.id, item.history[0].id, item.revision)).toThrow(
      /changed/,
    );
    expect(store.getSnapshot().workspace.investigations[0].protocol.population).toBe(
      "Newer population",
    );
  });
  it("rejects invalid historical schema and missing snapshots", () => {
    const { item } = setup();
    expect(() => validatedRevision(item, "missing", item.revision)).toThrow(/no longer available/);
    item.history[0].snapshot.protocol.sourceLimit = -1;
    expect(() => validatedRevision(item, item.history[0].id, item.revision)).toThrow();
  });
  it("blocks restoration during a storage conflict", () => {
    const { store, item } = setup();
    store.externalChange("changed");
    expect(() => store.restoreRevision(item.id, item.history[0].id, item.revision)).toThrow(
      /conflicts/,
    );
  });
  it("compares complete values without JSON or audit truncation", () => {
    const { item, initial } = setup();
    const a = snapshot(initial),
      b = snapshot(item);
    b.protocol.evidenceRequirements = "x".repeat(2500);
    b.protocol.methods = ["Interview", "Compare"];
    const diff = researchDiff(a, b);
    expect(diff.find((d) => d.field === "Evidence Requirements")?.after).toHaveLength(2500);
    expect(diff.find((d) => d.field === "Population")?.after).toBe("Enterprise buyers");
    expect(diff.find((d) => d.field === "Methods")?.after).toBe("Interview\nCompare");
    expect(researchDiff(b, b)).toEqual([]);
    expect(savedVersions(item)).toHaveLength(2);
  });
});
