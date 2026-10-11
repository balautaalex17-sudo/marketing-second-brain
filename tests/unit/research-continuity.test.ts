import { describe, expect, it } from "vitest";
import {
  emptyWorkspace,
  generatePlan,
  newInvestigation,
  revise,
  STORAGE_KEY,
  type SourceReference,
} from "@/lib/research-studio/model";
import { StudioStore } from "@/lib/research-studio/store";
import {
  defaultHistoryFilters,
  filterInvestigations,
  investigationActivity,
} from "@/lib/research-studio/activity";
import {
  meaningfulChange,
  readinessRequests,
  recordSourceAccess,
  selectContinuityRequests,
  selectContinuityInvestigations,
} from "@/lib/research-studio/continuity";

const source: SourceReference = {
  id: "shared-reference",
  title: "Procurement requirements",
  kind: "URL",
  url: "https://example.com/requirements",
  type: "Primary research",
  stage: "Assigned",
  access: "Restricted",
  publishedAt: "",
  retrievedAt: "",
  freshness: "Not checked",
  content: "",
  excerpt: "",
  size: 0,
  limitations: "Test fixture",
};
function fixture() {
  const workspace = emptyWorkspace();
  workspace.overviewInitialized = true;
  workspace.investigations = ["Buyer landscape", "Enterprise adoption"].map((title) => {
    const item = newInvestigation(title);
    item.protocol.population = "Enterprise buyers";
    item.plan.branches = generatePlan(item);
    item.plan.sources = [structuredClone(source)];
    for (const branch of item.plan.branches) {
      branch.sourceIds = [source.id];
      branch.requiredTypes = [source.type];
    }
    return item;
  });
  workspace.activeId = workspace.investigations[0].id;
  return workspace;
}
describe("Research Continuity dependencies", () => {
  it("groups a shared inaccessible source across all affected branches and investigations", () => {
    const requests = selectContinuityRequests(fixture());
    expect(requests).toHaveLength(1);
    expect(requests[0].members).toHaveLength(2);
    expect(requests[0].members.flatMap((m) => m.branches)).toHaveLength(6);
    expect(requests[0].summary).toContain("6 branches depend");
    expect(requests[0].source?.id).toBe(source.id);
  });
  it("keeps similarly named references separate without shared identity", () => {
    const workspace = fixture();
    workspace.investigations[1].plan.sources[0].url = "https://example.com/different";
    expect(selectContinuityRequests(workspace)).toHaveLength(2);
    workspace.investigations[1].plan.sources[0].url = source.url;
    workspace.investigations[1].plan.sources[0].id = "different-id";
    workspace.investigations[1].brief.referenceIds = ["different-id"];
    workspace.investigations[1].plan.branches.forEach((branch) => {
      branch.sourceIds = ["different-id"];
    });
    expect(selectContinuityRequests(workspace)).toHaveLength(2);
  });
  it("inspection is read-only and cannot clear an underlying blocker", () => {
    const workspace = fixture();
    const before = structuredClone(workspace);
    selectContinuityRequests(workspace);
    readinessRequests(workspace, workspace.activeId);
    expect(workspace).toEqual(before);
    expect(selectContinuityRequests(workspace)[0].state).toBe("Blocked");
  });
  it("updates the shared condition atomically, preserves branch/source IDs and records each change", () => {
    const workspace = fixture();
    const request = selectContinuityRequests(workspace)[0];
    const updated = recordSourceAccess(workspace, request.id, "Public");
    expect(selectContinuityRequests(updated)).toEqual([]);
    expect(readinessRequests(updated, updated.activeId)).toEqual([]);
    updated.investigations.forEach((item, i) => {
      expect(item.plan.sources[0].id).toBe(source.id);
      expect(item.plan.branches).toEqual(workspace.investigations[i].plan.branches);
      expect(item.history.at(-1)?.snapshot.plan.sources[0].access).toBe("Restricted");
      expect(item.activity.at(-1)?.changes).toEqual([
        { field: "Access permissions", before: "Restricted", after: "Public" },
      ]);
    });
    expect(workspace.investigations[0].plan.sources[0].access).toBe("Restricted");
  });
  it("retains pending requests, rejects stale requests and validates the recorded access status", () => {
    const workspace = fixture();
    const id = selectContinuityRequests(workspace)[0].id;
    expect(
      selectContinuityRequests(recordSourceAccess(workspace, id, "Permission required"))[0].state,
    ).toBe("Needs input");
    expect(() => recordSourceAccess(workspace, "missing", "Public")).toThrow("changed");
    expect(() => recordSourceAccess(workspace, id, "Granted by AI")).toThrow("existing");
  });
  it("grouped resolution survives storage reload without changing the active investigation", () => {
    const data = new Map<string, string>();
    const storage: Storage = {
      get length() {
        return data.size;
      },
      clear: () => {
        data.clear();
      },
      key: (index: number) => [...data.keys()][index] || null,
      getItem: (key: string) => data.get(key) || null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(fixture()));
    const store = new StudioStore();
    store.hydrate(storage);
    const before = store.getSnapshot().workspace;
    store.commit(
      recordSourceAccess(before, selectContinuityRequests(before)[0].id, "User supplied"),
    );
    const reloaded = new StudioStore();
    reloaded.hydrate(storage);
    expect(reloaded.getSnapshot().workspace.activeId).toBe(before.activeId);
    expect(selectContinuityRequests(reloaded.getSnapshot().workspace)).toEqual([]);
  });
  it("groups incomplete validation and limits readiness to the current investigation", () => {
    const workspace = fixture();
    workspace.investigations[0].plan.sources[0].access = "Public";
    workspace.investigations[0].plan.branches.forEach((branch) => {
      branch.quality = "";
    });
    const requests = readinessRequests(workspace, workspace.activeId);
    expect(requests).toHaveLength(1);
    expect(requests[0].kind).toBe("validation");
    expect(requests[0].members).toHaveLength(3);
  });
  it("explains actual source policy changes from recorded before/after values", () => {
    const item = revise(fixture().investigations[0], "Policy", (next) => {
      next.protocol.preference = "All sources";
    });
    const event = investigationActivity(item)[0];
    expect(meaningfulChange(event)).toBe("Source policy changed");
    expect(event.changes).toEqual([
      { field: "Preference", before: "Primary preferred", after: "All sources" },
    ]);
  });
  it.each([
    ["Enterprise buyers", "", "Target population cleared"],
    ["Enterprise buyers", "Public-sector buyers", "Target population changed"],
    ["", "Enterprise buyers", "Target population specified"],
  ])(
    "describes a population change from %j to %j without claiming confirmation",
    (before, after, label) => {
      const original = fixture().investigations[0];
      original.protocol.population = before;
      const item = revise(original, "Edit target population", (next) => {
        next.protocol.population = after;
      });
      const event = investigationActivity(item)[0];
      expect(meaningfulChange(event)).toBe(label);
      expect(event.title).toBe("Research scope changed");
      expect(event.changes).toEqual([{ field: "Target population", before, after }]);
      expect(original.protocol.population).toBe(before);
    },
  );
  it("keeps missing method and source coverage consistent across Readiness and History filters", () => {
    const workspace = fixture();
    workspace.investigations.forEach((item) => {
      item.plan.sources[0].access = "Public";
    });
    const branch = workspace.investigations[0].plan.branches[0];
    branch.methods = [];
    branch.sourceIds = [];
    const requests = readinessRequests(workspace, workspace.activeId);
    expect(requests.map((request) => request.kind)).toEqual(["methodology", "sources"]);
    expect(
      requests.every((request) => request.members[0].requirement.target.objectId === branch.id),
    ).toBe(true);
    const filtered = filterInvestigations(selectContinuityInvestigations(workspace), {
      ...defaultHistoryFilters,
      state: "Needs input",
    });
    expect(filtered.map((record) => record.id)).toEqual([workspace.activeId]);
    branch.methods = ["Comparative analysis"];
    branch.sourceIds = [source.id];
    expect(readinessRequests(workspace, workspace.activeId)).toEqual([]);
    expect(
      filterInvestigations(selectContinuityInvestigations(workspace), {
        ...defaultHistoryFilters,
        state: "Needs input",
      }),
    ).toEqual([]);
  });
});
