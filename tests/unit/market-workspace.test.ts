import { describe, expect, it } from "vitest";
import { marketFindingHistory, marketWorkspaceView } from "@/lib/research-engine/market-workspace";
import { researchEngineSample } from "@/lib/research-engine/sample";
import { researchNavigationViews, researchViews } from "@/lib/operator/workspace-navigation";

// Keep these boundary checks independent of how much illustrative data the preview contains.
function singleCustomerRun() {
  const run = researchEngineSample().runs[0];
  run.tasks = [run.tasks[0]];
  run.investigations = [run.investigations[0]];
  run.context.evidence = run.context.evidence.filter((source) =>
    ["sample-feedback", "sample-activation", "sample-method"].includes(source.id),
  );
  return run;
}

describe("shared Market workspace evidence boundaries", () => {
  it("keeps customer findings out of external market research", () => {
    const run = singleCustomerRun();
    const market = marketWorkspaceView(run, "market");
    const customers = marketWorkspaceView(run, "customers");
    expect(market.findings).toHaveLength(0);
    expect(market.records).toHaveLength(0);
    expect(market.gaps).toHaveLength(0);
    expect(customers.findings).toHaveLength(1);
    expect(customers.records.map((source) => source.id)).toEqual(["sample-feedback"]);
    expect(customers.opportunities.map((candidate) => candidate.id)).toEqual([
      run.candidates[1].id,
    ]);
    expect(customers.findings[0].claim.kind).toBe("source_claim");
    expect(customers.gaps).toEqual(["No observed paid demand."]);
  });

  it("counts unique available records while retaining unavailable and opposing references", () => {
    const run = singleCustomerRun();
    const claim = run.investigations[0].claims[0];
    claim.evidenceIds = ["sample-feedback", "sample-feedback", "missing-source"];
    claim.opposingEvidenceIds = ["sample-activation", "missing-opposition"];
    const view = marketWorkspaceView(run, "customers");
    expect(view.records).toHaveLength(2);
    expect(view.findings[0].records).toHaveLength(2);
    expect(view.findings[0].unavailable).toEqual(["missing-source", "missing-opposition"]);
    expect(view.findings[0].claim.opposingEvidenceIds).toEqual([
      "sample-activation",
      "missing-opposition",
    ]);
  });

  it("uses explicit task capabilities and does not classify findings by keyword", () => {
    const run = singleCustomerRun();
    run.investigations[0].claims[0].statement = "Market demand and distribution changed.";
    expect(marketWorkspaceView(run, "market").findings).toHaveLength(0);
    run.tasks[0].capability = "distribution";
    expect(marketWorkspaceView(run, "market").findings).toHaveLength(1);
    expect(marketWorkspaceView(run, "customers").findings).toHaveLength(0);
  });

  it("does not count generator or evaluator tasks as customer investigations", () => {
    const run = singleCustomerRun();
    run.tasks[0].phase = "judge";
    expect(marketWorkspaceView(run, "customers").tasks).toHaveLength(0);
  });

  it("supports a first run with no fabricated data", () => {
    const view = marketWorkspaceView(undefined, "customers");
    expect(view.findings).toEqual([]);
    expect(view.records).toEqual([]);
    expect(view.opportunities).toEqual([]);
    expect(view.coverage).toEqual([
      { capability: "customers", findings: 0 },
      { capability: "offer", findings: 0 },
    ]);
  });

  it("has one Market destination while preserving customer deep links", () => {
    expect(researchNavigationViews.filter((view) => view.id === "market")).toHaveLength(1);
    expect(researchNavigationViews.map((view) => view.id)).not.toContain("customers");
    expect(researchViews.some((view) => view.id === "customers")).toBe(true);
  });

  it("plots actual saved cycles in time order without manufacturing missing months", () => {
    const older = singleCustomerRun();
    older.id = "older";
    older.createdAt = "2026-08-03T09:00:00Z";
    const newer = structuredClone(older);
    newer.id = "newer";
    newer.createdAt = "2026-10-03T09:00:00Z";
    newer.investigations[0].claims.push(structuredClone(newer.investigations[0].claims[0]));
    expect(marketFindingHistory([newer, older, older], "customers")).toEqual([
      { id: "older", at: older.createdAt, findings: 1 },
      { id: "newer", at: newer.createdAt, findings: 2 },
    ]);
    expect(marketFindingHistory([older], "market")[0].findings).toBe(0);
    expect(marketFindingHistory([], "customers")).toEqual([]);
  });

  it("omits invalid cycle dates and limits the history to six saved cycles", () => {
    const source = researchEngineSample().runs[0];
    const runs = Array.from({ length: 8 }, (_, index) => ({
      ...structuredClone(source),
      id: String(index),
      createdAt: `2026-10-0${index + 1}T09:00:00Z`,
    }));
    runs.push({ ...structuredClone(source), id: "invalid", createdAt: "unknown" });
    expect(marketFindingHistory(runs, "customers").map((point) => point.id)).toEqual([
      "2",
      "3",
      "4",
      "5",
      "6",
      "7",
    ]);
  });
});
