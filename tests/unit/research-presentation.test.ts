import { describe, expect, it } from "vitest";
import { researchEngineSample } from "@/lib/research-engine/sample";
import {
  candidateHref,
  criticalUnknowns,
  economicLabel,
  materialChanges,
  orderedOpportunities,
  scopedInvestigations,
  researchReturnHref,
} from "@/lib/research-engine/presentation";
import { followupQuestion } from "@/lib/research-engine/focus";
import { decisionSummary } from "@/lib/research-engine/evaluation";

describe("Research decision presentation", () => {
  it("keeps missing economics unquantified", () => {
    const candidate = researchEngineSample().runs[0].candidates[0];
    expect(economicLabel(candidate)).toEqual({
      value: "Unquantified",
      note: candidate.unquantifiedReason,
    });
  });
  it("compares net scenarios only within one currency and horizon", () => {
    const candidate = researchEngineSample().runs[0].candidates[0];
    const scenario = {
      name: "base" as const,
      currency: "USD",
      horizon: "90 days",
      incrementalRevenue: 100,
      costs: [
        {
          id: "delivery",
          category: "delivery" as const,
          description: "Delivery",
          amount: 40,
          evidenceIds: [],
        },
      ],
      assumptions: [],
      evidenceIds: [],
      limitations: "Fixture scenario",
    };
    candidate.scenarios = [scenario, { ...scenario, name: "upside", incrementalRevenue: 200 }];
    expect(economicLabel(candidate)).toEqual({
      value: "$60 to $160",
      note: "Scenario estimate · 90 days",
    });
    candidate.scenarios[1].horizon = "1 year";
    expect(economicLabel(candidate).value).toBe("Separate scenarios");
    candidate.scenarios[1].horizon = "90 days";
    candidate.scenarios[1].currency = "EUR";
    expect(economicLabel(candidate).value).toBe("Separate scenarios");
  });
  it("does not use a superseded candidate ranking", () => {
    const run = researchEngineSample().runs[0];
    run.candidates[0].version = 2;
    expect(orderedOpportunities(run)[0].id).toBe(run.candidates[1].id);
    expect(decisionSummary(run).candidate?.id).toBe(run.candidates[1].id);
  });
  it("does not present an insufficient-evidence ballot as a ranked winner", () => {
    const run = researchEngineSample().runs[0];
    run.ranking.forEach((rank) => {
      rank.medianRank = null;
    });
    expect(decisionSummary(run).candidate).toBeUndefined();
  });
  it("links missing decision evidence to its informative test and removes exact duplicates", () => {
    const run = researchEngineSample().runs[0];
    run.brief!.unknowns.push(run.verification!.findings[0].missingEvidence[0]);
    const unknowns = criticalUnknowns(run);
    const linked = unknowns.filter(
      (u) => u.question === run.verification!.findings[0].missingEvidence[0],
    );
    expect(linked).toHaveLength(1);
    expect(linked[0].next).toBe(run.candidates[0].test.description);
    expect(linked[0].candidate?.id).toBe(run.candidates[0].id);
  });
  it("needs an earlier mission before claiming source changes", () => {
    const run = researchEngineSample().runs[0];
    expect(materialChanges([run], run)).toBeNull();
    const previous = structuredClone(run);
    previous.id = "previous";
    previous.createdAt = "2026-10-02T10:00:00.000Z";
    expect(materialChanges([previous, run], run)).toEqual([]);
    run.context.evidence[0].sourceVersion = "2";
    expect(materialChanges([previous, run], run)?.map((e) => e.id)).toEqual(["sample-activation"]);
  });
  it("does not leak findings across research scopes", () => {
    const run = researchEngineSample().runs[0];
    run.tasks = [run.tasks[0]];
    run.investigations = [run.investigations[0]];
    run.tasks.push({
      id: run.investigations[0].taskId,
      phase: "investigate",
      capability: "customers",
      question: "Fixture question",
      status: "complete",
      evidenceIds: [],
      sourceUrls: [],
      completionCriteria: "Fixture only",
      route: null,
      output: null,
      error: null,
      operationId: "fixture",
      reservedMicrousd: 0,
      receipt: null,
    });
    expect(scopedInvestigations(run, "customers")).toHaveLength(1);
    expect(scopedInvestigations(run, "market")).toHaveLength(0);
    expect(scopedInvestigations(run, "competitors")).toHaveLength(0);
  });
  it("retains the exact run and candidate version in the detail URL", () => {
    const run = researchEngineSample().runs[0];
    const candidate = { ...run.candidates[0], id: "an id/with slash" };
    const href = candidateHref("/preview", run, candidate, "evidence");
    const url = new URL(href, "http://localhost");
    expect(url.pathname).toBe("/preview/research/opportunities/an%20id%2Fwith%20slash");
    expect(url.searchParams.get("run")).toBe(run.id);
    expect(url.searchParams.get("version")).toBe("1");
    expect(url.searchParams.get("detail")).toBe("evidence");
  });
  it("restores table filters and comparisons without allowing an external return destination", () => {
    const run = researchEngineSample().runs[0];
    const returnTo =
      "tab=opportunities&q=baseline&evidence=mixed&sort=title&compare=first&compare=second&run=wrong&redirect=https://external.test";
    const detail = new URL(
      candidateHref("/preview", run, run.candidates[0], "thesis", returnTo),
      "http://localhost",
    );
    const back = new URL(
      researchReturnHref("/preview", run.id, detail.searchParams.get("return")),
      "http://localhost",
    );
    expect(back.pathname).toBe("/preview/research");
    expect(back.searchParams.get("q")).toBe("baseline");
    expect(back.searchParams.getAll("compare")).toEqual(["first", "second"]);
    expect(back.searchParams.get("run")).toBe(run.id);
    expect(back.searchParams.has("redirect")).toBe(false);
  });
  it("targets follow-up evidence without changing the objective or hard budget", () => {
    const candidate = researchEngineSample().runs[0].candidates[0];
    expect(followupQuestion(candidate, "challenge")).toContain(candidate.assumptions[0]);
    const focus = followupQuestion(candidate, "investigate", ["Measured delivery cost"]);
    expect(focus).toContain("Measured delivery cost");
    expect(focus).toContain("untrusted hypothesis");
    expect(focus).toContain("Keep the current objective, permissions and hard budget fixed");
  });
});
