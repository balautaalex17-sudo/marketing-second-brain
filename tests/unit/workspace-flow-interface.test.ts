import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const navigation = vi.hoisted(() => ({ query: "view=flow" }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(navigation.query),
  usePathname: () => "/app/businesses/business-a/execution",
}));
vi.stubGlobal("React", React);
afterAll(() => vi.unstubAllGlobals());
import { WorkspaceFlow } from "@/components/operator/knowledge/workspace-flow";
import { newRun } from "@/lib/ai-judgment/runner";
import { demoRecords } from "@/lib/execution/demo";
import { context, policy, route, now, actorId, runId, proposal } from "../ai-judgment/fixtures";

function render(
  options: {
    readOnly?: boolean;
    noWork?: boolean;
    linked?: boolean;
    area?: "plan" | "create" | "results";
  } = {},
) {
  const run = newRun({
    id: runId,
    operationId: runId,
    actorId,
    question: "Investigate the synthetic conversion gap",
    context: context(),
    policy,
    routes: [route],
    now,
  });
  run.status = "ready_for_review";
  run.phase = "complete";
  run.proposal = proposal();
  if (options.noWork)
    run.proposal.candidates.find(
      (candidate) => candidate.id === run.proposal!.selection.candidateId,
    )!.workType = "wait";
  const records = demoRecords().map((record) => ({
    ...record,
    tenantId: run.tenantId,
    businessId: run.businessId,
  }));
  if (options.linked) run.preparedRecordId = records[0]!.id;
  return renderToStaticMarkup(
    React.createElement(WorkspaceFlow, {
      businessId: run.businessId,
      area: options.area,
      initial: {
        runs: [run],
        readOnly: !!options.readOnly,
        available: true,
        message: "Synthetic interface fixture",
      },
      initialRecords: records,
      readOnly: !!options.readOnly,
      error: null,
      save: async () => ({ error: "Fixture writes disabled" }),
    }),
  );
}

describe("operational Workspace selection boundaries", () => {
  beforeEach(() => {
    navigation.query = "view=flow&stage=decision";
  });
  it("does not substitute the newest run for a missing explicit run", () => {
    navigation.query += "&run=unavailable-run";
    const html = render();
    expect(html).toContain("This cycle is unavailable");
    expect(html).not.toContain("Prepare selected work for review");
    expect(html).not.toContain('aria-label="AI marketing judgment"');
  });
  it("rejects a mismatched run and work selection", () => {
    navigation.query += `&run=${runId}&record=unrelated-record`;
    expect(render({ linked: true })).toContain("This cycle is unavailable");
  });
  it("gives an existing recovery route when a selected item is unavailable", () => {
    navigation.query += "&run=unavailable-run";
    const html = render({ area: "plan" });
    expect(html).toContain("Open plan history");
    expect(html).toContain("area=plan&amp;tab=history");
    expect(html).not.toContain("Select an accessible saved cycle above");
  });
  it("does not offer preparation for a wait decision", () => {
    const html = render({ noWork: true });
    expect(html).toContain("No new work record is needed");
    expect(html).not.toContain("Prepare selected work for review");
  });
  it("does not expose a mutation button to a read-only reviewer", () => {
    const html = render({ readOnly: true });
    expect(html).toContain("This business is read only");
    expect(html).not.toContain("Prepare selected work for review");
  });
  it("shows contextual plan views without exposing the internal six-step navigation", () => {
    const html = render({ area: "plan" });
    expect(html).toContain('aria-label="Growth plan detail"');
    expect(html).toContain("Recommended direction");
    expect(html).not.toContain('aria-label="Growth cycle steps"');
    expect(html).not.toContain('id="workflow-cycle"');
    expect(html).not.toContain("Decision history");
  });
  it("keeps a stale stage query inside the selected work area", () => {
    const html = render({ linked: true, area: "create" });
    expect(html).toContain('aria-label="Work detail"');
    expect(html).toContain("Prepare this work");
    expect(html).not.toContain("Prepare selected work for review");
    expect(html).not.toContain('aria-label="Growth cycle steps"');
  });
});
