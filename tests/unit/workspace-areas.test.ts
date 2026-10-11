import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const navigation = vi.hoisted(() => ({ query: "" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(navigation.query),
}));
vi.mock("@/lib/operator/workspace-actions", () => ({
  workspaceActions: () => [],
}));
vi.stubGlobal("React", React);

import { WorkspaceAreas } from "@/components/operator/knowledge/workspace-areas";
import type { JudgmentWorkspaceView } from "@/lib/ai-judgment/server";
import type { ExecutionRecord } from "@/lib/execution/contracts";
import type { KnowledgeHubModel } from "@/lib/operator/knowledge-hub";

afterAll(() => vi.unstubAllGlobals());

const hub = {
  brief: { business: { id: "business-a" } },
  lessons: null,
} as unknown as KnowledgeHubModel;

const judgment = (overrides: Partial<JudgmentWorkspaceView> = {}) =>
  ({
    runs: [],
    available: true,
    readOnly: false,
    message: "Reasoning is ready.",
    ...overrides,
  }) as JudgmentWorkspaceView;

function record({
  id,
  title,
  attempts = [],
  reviews = [],
  learnings = [],
  results = [],
}: {
  id: string;
  title: string;
  attempts?: { version: number }[];
  reviews?: { version: number; decision: string; type: string }[];
  learnings?: { version: number; promotionState: string; statement: string }[];
  results?: { version: number; conclusion: string; interpretation: string }[];
}) {
  return {
    id,
    businessId: "business-a",
    state: "draft",
    versions: [
      { number: 1, plan: { title: `${title} old`, objective: "Old objective" } },
      { number: 2, plan: { title, objective: "Current objective" } },
    ],
    attempts,
    reviews,
    learnings,
    results,
  } as unknown as ExecutionRecord;
}

function renderArea(area: "plan" | "create" | "results", records: ExecutionRecord[], view = "") {
  navigation.query = `area=${area}${view ? `&${view}` : ""}`;
  return renderToStaticMarkup(
    React.createElement(
      WorkspaceAreas,
      {
        area,
        hub,
        judgment: judgment(),
        records,
        executionError: null,
      },
      React.createElement("div", null, "flow child"),
    ),
  );
}

describe("WorkspaceAreas job views", () => {
  it("opens a history run without keeping the history tab", () => {
    navigation.query = "area=plan&tab=history";
    const html = renderToStaticMarkup(
      React.createElement(
        WorkspaceAreas,
        {
          area: "plan",
          hub,
          judgment: judgment({
            runs: [
              {
                id: "run-1",
                question: "Check the conversion gap",
                status: "complete",
                createdAt: "2026-09-20",
              } as never,
            ],
          }),
          records: [],
          executionError: null,
        },
        React.createElement("div", null, "flow child"),
      ),
    );

    expect(html).toContain("area=plan&amp;view=flow&amp;run=run-1&amp;stage=decision");
    expect(html).not.toContain("tab=history&amp;view=flow");
  });

  it("keeps a new current-version plan in preparation when an old version was attempted", () => {
    const html = renderArea(
      "create",
      [record({ id: "record-1", title: "Current plan", attempts: [{ version: 1 }] })],
      "tab=prepare",
    );

    expect(html).toContain("Current plan");
    expect(html).not.toContain("No work is in preparation");
  });

  it("shows only current-version pending non-outcome reviews", () => {
    const html = renderArea(
      "create",
      [
        record({
          id: "record-1",
          title: "Needs review",
          reviews: [{ version: 2, decision: "pending", type: "study" }],
        }),
        record({
          id: "record-2",
          title: "Old review",
          reviews: [{ version: 1, decision: "pending", type: "study" }],
        }),
        record({
          id: "record-3",
          title: "Outcome review",
          reviews: [{ version: 2, decision: "pending", type: "result" }],
        }),
      ],
      "tab=review",
    );

    expect(html).toContain("Needs review");
    expect(html).not.toContain("Old review");
    expect(html).not.toContain("Outcome review");
  });

  it("shows only unsettled current-version learning candidates", () => {
    const html = renderArea(
      "results",
      [
        record({
          id: "record-1",
          title: "Experiment A",
          learnings: [
            { version: 2, promotionState: "candidate", statement: "Review this lesson" },
            { version: 2, promotionState: "reviewed_local_candidate", statement: "Settled lesson" },
            { version: 1, promotionState: "candidate", statement: "Old lesson" },
            { version: 2, promotionState: "rejected", statement: "Rejected lesson" },
          ],
        }),
      ],
      "tab=learning",
    );

    expect(html).toContain("Review this lesson");
    expect(html).not.toContain("Settled lesson");
    expect(html).not.toContain("Old lesson");
    expect(html).not.toContain("Rejected lesson");
  });

  it("names outcome rows with the actual work title", () => {
    const html = renderArea(
      "results",
      [
        record({
          id: "record-1",
          title: "Landing page test",
          results: [{ version: 2, conclusion: "inconclusive", interpretation: "Small sample" }],
        }),
      ],
      "tab=outcomes",
    );

    expect(html).toContain("Landing page test · Inconclusive");
  });

  it("shows unavailable reasoning on plan history", () => {
    navigation.query = "area=plan&tab=history";
    const html = renderToStaticMarkup(
      React.createElement(
        WorkspaceAreas,
        {
          area: "plan",
          hub,
          judgment: judgment({ available: false, message: "Reasoning data is unavailable." }),
          records: [],
          executionError: null,
        },
        React.createElement("div", null, "flow child"),
      ),
    );

    expect(html).toContain("Reasoning data is unavailable.");
    expect(html).toContain("Saved run history is unavailable");
  });

  it("does not describe unavailable results or lessons as empty", () => {
    navigation.query = "area=results&tab=lessons";
    const unavailableLessons = renderToStaticMarkup(
      React.createElement(WorkspaceAreas, {
        area: "results",
        hub,
        judgment: judgment(),
        records: [],
        executionError: null,
      }),
    );
    expect(unavailableLessons).toContain("Saved lessons could not be loaded");
    expect(unavailableLessons).not.toContain("No saved lessons");
    navigation.query = "area=results&tab=outcomes";
    const unavailableResults = renderToStaticMarkup(
      React.createElement(WorkspaceAreas, {
        area: "results",
        hub,
        judgment: judgment(),
        records: [],
        executionError: "Storage unavailable",
      }),
    );
    expect(unavailableResults).toContain("Storage unavailable");
    expect(unavailableResults).not.toContain("No outcomes");
  });
});
