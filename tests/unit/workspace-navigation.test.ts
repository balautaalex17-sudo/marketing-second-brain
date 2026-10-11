import { describe, expect, it } from "vitest";
import { deliveryPages } from "@/lib/delivery/contracts";
import {
  workspaceAreas,
  workspaceActiveDestination,
  workspaceDestinationHref,
  knowledgeViews,
  executionGroups,
  executionGroupForView,
  researchViews,
} from "@/lib/operator/workspace-navigation";
import { intelligencePage } from "@/lib/operator/intelligence";

describe("workspace navigation", () => {
  it("shows three areas with only their primary tasks", () => {
    const execution = workspaceAreas.find((area) => area.id === "execution")!;
    expect(workspaceAreas.map((area) => area.label)).toEqual([
      "Intelligence",
      "Strategy",
      "Execution",
    ]);
    expect(execution.items.map((item) => item.view)).toEqual(["work", "experiments", "review"]);
    expect(workspaceAreas[0].items.map((item) => item.label)).toEqual([
      "Research",
      "Assumptions",
      "Knowledge",
    ]);
    expect(workspaceAreas[1].items.map((item) => item.label)).toEqual([
      "Overview",
      "Direction",
      "Opportunities",
      "Priorities",
      "Roadmap",
    ]);
    expect(execution.items.map((item) => item.label)).toEqual([
      "Production",
      "Experiments",
      "Performance",
    ]);
    for (const item of execution.items) {
      expect(workspaceDestinationHref(item, "business-a", "cycle-a")).toBe(
        `/app/businesses/business-a/delivery?tab=${item.view}&cycle=cycle-a`,
      );
    }
  });
  it("keeps all eight execution workflows reachable once, with their original routes", () => {
    const viewIds = executionGroups.flatMap((group) => group.views.map((view) => view.id));
    expect(viewIds.sort()).toEqual([...deliveryPages].sort());
    expect(new Set(viewIds).size).toBe(deliveryPages.length);
    for (const group of executionGroups) {
      for (const view of group.views) {
        const destination = { ...view, route: "delivery" as const, view: view.id };
        expect(workspaceDestinationHref(destination, "business-a", "cycle-a")).toBe(
          `/app/businesses/business-a/delivery?tab=${view.id}&cycle=cycle-a`,
        );
        expect(workspaceDestinationHref(destination)).toBe(`/preview/delivery?tab=${view.id}`);
        expect(
          workspaceActiveDestination({
            planning: false,
            researching: false,
            delivery: true,
            section: "knowledge",
            tab: view.id,
          }),
        ).toBe(group.id);
      }
    }
  });
  it("keeps growth constraints within Direction, including direct links", () => {
    expect(
      workspaceActiveDestination({
        planning: true,
        researching: false,
        delivery: false,
        section: "knowledge",
        tab: "bottlenecks",
      }),
    ).toBe("direction");
    expect(
      workspaceDestinationHref({
        id: "bottlenecks",
        label: "Growth Constraints",
        route: "strategy",
        view: "bottlenecks",
      }),
    ).toBe("/preview/strategy?tab=bottlenecks");
  });
  it("keeps research support views together and also preserves opportunities in Strategy", () => {
    expect(researchViews.map((view) => view.id)).toEqual([
      "research",
      "market",
      "customers",
      "competitors",
      "opportunities",
      "gaps",
    ]);
    for (const view of researchViews) {
      expect(
        workspaceActiveDestination({
          planning: false,
          researching: true,
          delivery: false,
          section: "knowledge",
          tab: view.id,
          researchArea: true,
        }),
      ).toBe("research");
    }
  });
  it("preserves cycle identifiers when crossing areas", () => {
    for (const area of workspaceAreas) {
      for (const item of area.items) {
        const url = new URL(
          workspaceDestinationHref(item, "business-a", "cycle / a"),
          "https://local.test",
        );
        expect(url.searchParams.get("cycle")).toBe("cycle / a");
      }
    }
  });
  it("places opportunities in Strategy without changing its research route", () => {
    const strategy = workspaceAreas.find((area) => area.id === "strategy")!;
    const item = strategy.items.find((item) => item.id === "opportunities")!;
    expect(workspaceDestinationHref(item, undefined, "cycle-a")).toBe(
      "/preview/research?tab=opportunities&cycle=cycle-a",
    );
    expect(
      workspaceActiveDestination({
        planning: false,
        researching: true,
        delivery: false,
        section: "knowledge",
        tab: "opportunities",
      }),
    ).toBe("opportunities");
  });
  it("groups supporting knowledge views under the same primary destination", () => {
    expect(knowledgeViews.map((view) => view.id)).toEqual([
      "claims",
      "evidence",
      "sources",
      "graph",
    ]);
    expect(intelligencePage(null)).toBe("knowledge");
    expect(intelligencePage("evidence")).toBe("knowledge");
    for (const section of ["knowledge", "evidence", "sources", "graph"]) {
      expect(
        workspaceActiveDestination({
          planning: false,
          researching: false,
          delivery: false,
          section,
          tab: null,
        }),
      ).toBe("knowledge");
    }
    const item = workspaceAreas[0].items.find((item) => item.id === "knowledge")!;
    expect(workspaceDestinationHref(item)).toBe("/preview/intelligence?section=knowledge");
    expect(workspaceDestinationHref(item, "business-a")).toBe(
      "/app/businesses/business-a/memory?section=knowledge",
    );
  });
  it("keeps gaps inside Research and rejects invalid active tabs", () => {
    expect(
      workspaceActiveDestination({
        planning: false,
        researching: false,
        delivery: false,
        section: "gaps",
        tab: null,
      }),
    ).toBe("research");
    for (const tab of [null, "invalid", "toString", "constructor"]) {
      expect(executionGroupForView(tab).id).toBe("work");
      expect(
        workspaceActiveDestination({
          planning: true,
          researching: false,
          delivery: false,
          section: "knowledge",
          tab,
        }),
      ).toBe("focus");
      expect(
        workspaceActiveDestination({
          planning: false,
          researching: false,
          delivery: true,
          section: "knowledge",
          tab,
        }),
      ).toBe("work");
    }
  });
});
