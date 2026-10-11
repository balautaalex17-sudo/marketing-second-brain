import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { researchEngineSample } from "@/lib/research-engine/sample";
import {
  candidateRanking,
  currentBallots,
  evidenceComposition,
  evidenceLibraryId,
  evidenceLibraryScope,
  freshnessDistribution,
  rankHistory,
  relatedCandidates,
  researchCoverage,
  researchDiff,
  sourceFreshness,
  sourceHref,
} from "@/lib/research-engine/intelligence-view";
import {
  EvaluationPanel,
  ResearchActivity,
  ResearchOrchestration,
  ResearchCoverage,
  RunPreflight,
} from "@/components/operator/research/intelligence-panels";
import { researchReturnHref } from "@/lib/research-engine/presentation";
import { EvidenceSignals } from "@/components/operator/research/evidence-signals";

const mission = () => researchEngineSample().runs[0];
const now = Date.parse("2026-10-04T11:00:00Z");
const inspect = () => {};

describe("Research intelligence evidence boundaries", () => {
  it("shows an explicit evidence gap instead of a made-up source graph", () => {
    const run = mission();
    run.context.evidence = [];
    const markup = renderToStaticMarkup(
      createElement(EvidenceSignals, { run, candidate: run.candidates[0], now, inspect }),
    );
    expect(markup).toContain("No linked sources yet");
    expect(markup).toContain("2 linked records are unavailable");
    expect(markup).not.toContain('aria-label="Linked source retrieval ages"');
    expect(markup).not.toContain('data-slot="share-bar-list"');
  });
  it("uses the complete saved source snapshot when there is no selected opportunity", () => {
    const run = mission();
    run.candidates = [];
    const markup = renderToStaticMarkup(createElement(EvidenceSignals, { run, now, inspect }));
    expect(markup).toContain("Preserved in this mission snapshot");
    expect(markup.replace(/<[^>]*>/g, "")).toContain(`${run.context.evidence.length} records`);
    expect(markup).toContain('aria-label="Mission source retrieval ages"');
    expect(
      evidenceLibraryScope(run, evidenceLibraryId(undefined, { kind: "private" })).records,
    ).toEqual(run.context.evidence);
  });
  it("keeps chart drill-downs scoped to the selected opportunity's exact citations", () => {
    const run = mission();
    const scope = evidenceLibraryScope(
      run,
      evidenceLibraryId("activation", { kind: "private", bin: 1 }),
    );
    expect(scope.candidate?.id).toBe("activation");
    expect(scope.records.map((record) => record.id)).toEqual(run.candidates[0].evidenceIds);
    expect(scope).toMatchObject({ kind: "private", bin: 1, unavailable: false });
    expect(evidenceLibraryScope(run, "activation").records).toEqual(scope.records);
    expect(
      evidenceLibraryScope(run, evidenceLibraryId(undefined, { kind: "public" })).records,
    ).toEqual(run.context.evidence);
  });
  it("does not broaden an unavailable or malformed chart scope to the whole mission", () => {
    const run = mission();
    for (const id of [
      evidenceLibraryId("different-business-opportunity", {}),
      'scope:{"candidateId":null,"kind":"private","bin":9}',
      'scope:{"candidateId":null,"kind":"unsupported","bin":null}',
      "scope:invalid-json",
    ]) {
      expect(evidenceLibraryScope(run, id)).toMatchObject({ records: [], unavailable: true });
    }
  });
  it("counts preserved citations, opposition, missing records and source dependence separately", () => {
    const run = mission();
    run.candidates[0].evidenceIds.push("missing-record");
    run.candidates[0].opposingEvidenceIds.push(run.candidates[0].evidenceIds[0]);
    run.context.evidence[2].dependenceKey = run.context.evidence[0].dependenceKey;
    const composition = evidenceComposition(run, run.candidates[0]);
    expect(composition.records).toHaveLength(2);
    expect(composition.cited).toBe(2);
    expect(composition.opposing).toBe(1);
    expect(composition.unavailable).toBe(1);
    expect(composition.origins).toBe(1);
  });
  it("traces only explicit citations including opposing evidence", () => {
    const run = mission();
    expect(relatedCandidates(run, "sample-activation").map((candidate) => candidate.id)).toEqual([
      "activation",
    ]);
    run.candidates[1].opposingEvidenceIds.push("sample-activation");
    expect(relatedCandidates(run, "sample-activation")).toHaveLength(2);
    expect(relatedCandidates(run, "unlinked-record")).toEqual([]);
  });
  it("does not convert retrieval age into source expiry", () => {
    const source = mission().context.evidence[0];
    source.retrievedAt = "2026-09-01T10:00:00Z";
    source.validUntil = null;
    expect(sourceFreshness(source, now, 24)).toMatchObject({
      expired: false,
      refreshDue: true,
      validity: "Review needed",
    });
    source.validUntil = "2026-10-05T10:00:00Z";
    expect(sourceFreshness(source, now, 24)).toMatchObject({
      expired: false,
      refreshDue: true,
      validity: "Within review date",
    });
    source.validUntil = "2026-10-04T10:00:00Z";
    expect(sourceFreshness(source, now, 24).expired).toBe(true);
  });
  it("keeps invalid and future retrieval dates unknown", () => {
    const source = mission().context.evidence[0];
    for (const retrievedAt of ["not-a-date", "2027-01-01T10:00:00Z"]) {
      expect(sourceFreshness({ ...source, retrievedAt }, now, 24)).toMatchObject({
        ageHours: null,
        refreshDue: false,
      });
    }
  });
  it("builds recency buckets from saved retrieval dates only", () => {
    const source = mission().context.evidence[0];
    const records = [
      "2026-10-04T10:00:00Z",
      "2026-10-01T10:00:00Z",
      "2026-09-15T10:00:00Z",
      "2026-08-01T10:00:00Z",
      "invalid",
    ].map((retrievedAt) => ({ ...source, retrievedAt }));
    const distribution = freshnessDistribution(records, now, 24);
    expect(distribution.bins.map((bin) => bin.count)).toEqual([1, 1, 1, 1, 1]);
    expect(distribution.latest).toBe("2026-10-04T10:00:00.000Z");
    expect(distribution.oldest).toBe("2026-08-01T10:00:00.000Z");
    expect(distribution.reviewNeeded).toBe(5);
  });
  it("never offers script or credential-bearing locators as source links", () => {
    const source = mission().context.evidence[0];
    for (const locator of [
      "javascript:alert(1)",
      "https://name:secret@example.com",
      "Product notes",
      "file:///private",
    ])
      expect(sourceHref({ ...source, locator })).toBeNull();
    expect(sourceHref({ ...source, locator: "https://example.com/research" })).toBe(
      "https://example.com/research",
    );
  });
  it("excludes ballots from a different frozen evidence packet", () => {
    const run = mission();
    run.ballots.push({ ...run.ballots[0], taskId: "stale-ballot", packetHash: "old-packet" });
    expect(currentBallots(run)).toHaveLength(2);
    run.packetHash = null;
    expect(currentBallots(run)).toEqual([]);
  });
  it("requires a ranking for the current opportunity version", () => {
    const run = mission();
    run.candidates[0].version++;
    expect(candidateRanking(run, run.candidates[0])).toBeUndefined();
  });
  it("distinguishes assignments and findings from knowledge completeness", () => {
    const run = mission();
    run.tasks = [run.tasks[0]];
    run.investigations = [run.investigations[0]];
    const coverage = researchCoverage(run);
    expect(coverage.find((area) => area.capability === "customers")?.status).toBe(
      "Finding recorded",
    );
    expect(coverage.find((area) => area.capability === "market")?.status).toBe("Not investigated");
    run.tasks[0].status = "failed";
    expect(researchCoverage(run).find((area) => area.capability === "customers")?.status).toBe(
      "Needs attention",
    );
  });
  it("does not compare evidence across tenants or future missions", () => {
    const run = mission();
    const other = {
      ...structuredClone(run),
      id: "other",
      tenantId: "other-tenant",
      createdAt: "2026-10-02T10:00:00Z",
    };
    const later = { ...structuredClone(run), id: "later", createdAt: "2026-10-05T10:00:00Z" };
    expect(researchDiff([run, other, later], run)).toBeNull();
  });
  it("records exact source revisions and rank changes without fabricating assumption outcomes", () => {
    const run = mission();
    const previous = { ...structuredClone(run), id: "earlier", createdAt: "2026-10-02T10:00:00Z" };
    run.context.evidence[0].sourceVersion = "2";
    run.ranking[0].medianRank = 2;
    const diff = researchDiff([run, previous], run)!;
    expect(diff.newSources.map((source) => source.id)).toEqual(["sample-activation"]);
    expect(diff.rankChanges[0]).toMatchObject({ before: 1, after: 2 });
    expect(diff.resolvedUnknowns).toEqual([]);
    expect(diff).not.toHaveProperty("invalidatedAssumptions");
  });
  it("rejects rank comparisons across horizons or changed candidate pools", () => {
    const run = mission();
    const previous = { ...structuredClone(run), id: "earlier", createdAt: "2026-10-02T10:00:00Z" };
    previous.policy.horizon = "A different business horizon";
    expect(researchDiff([run, previous], run)?.comparable).toBe(false);
    expect(rankHistory([run, previous], run, run.candidates[0])).toHaveLength(1);
    previous.policy.horizon = run.policy.horizon;
    previous.candidates.pop();
    expect(researchDiff([run, previous], run)?.rankChanges).toEqual([]);
    expect(rankHistory([run, previous], run, run.candidates[0])).toHaveLength(1);
  });
  it("restores relational selection through the safe analysis return URL", () => {
    const href = researchReturnHref(
      "/preview",
      mission().id,
      "tab=research&focus=feedback&expanded=feedback&redirect=https://evil.test",
    );
    const params = new URL(href, "https://local.test").searchParams;
    expect(params.get("focus")).toBe("feedback");
    expect(params.get("expanded")).toBe("feedback");
    expect(params.has("redirect")).toBe(false);
  });
});

describe("Research execution presentation", () => {
  it("labels illustrative agreement separately from live model execution", () => {
    const run = mission();
    const html = renderToStaticMarkup(
      createElement(EvaluationPanel, { run, candidate: run.candidates[0], sample: true }),
    );
    expect(html).toContain("Fixture agreement, not live model consensus");
    expect(html).toContain("not the probability of commercial success");
  });
  it("keeps missing independent evaluations unknown", () => {
    const run = mission();
    run.ballots = [];
    run.ranking = [];
    run.packetHash = null;
    const html = renderToStaticMarkup(
      createElement(EvaluationPanel, { run, candidate: run.candidates[0], sample: false }),
    );
    expect(html).toContain("No independent evaluations are recorded");
    expect(html).toContain("Unknown");
    expect(html).not.toContain("100%");
  });
  it("does not display stale consensus when a saved ranking has no current-packet ballots", () => {
    const run = mission();
    run.packetHash = "new-packet-without-ballots";
    const html = renderToStaticMarkup(
      createElement(EvaluationPanel, { run, candidate: run.candidates[0], sample: false }),
    );
    expect(html).toContain("Unknown");
    expect(html).not.toContain("100%");
  });
  it.each(["pending", "running", "failed"] as const)(
    "exposes saved %s execution without manufacturing receipts",
    (status) => {
      const run = mission();
      run.status = "active";
      run.phase = "investigate";
      run.tasks[0].status = status;
      run.tasks[0].error = status === "failed" ? "Fixture: source unavailable" : null;
      const html = renderToStaticMarkup(
        createElement(ResearchActivity, { run, sample: false, inspect }),
      );
      expect(html).toContain(status);
      expect(html).toContain("No receipt");
      expect(html).toContain("0 provider receipts");
      if (status === "failed") expect(html).toContain("Fixture: source unavailable");
    },
  );
  it("does not mark absent phase outputs as completed", () => {
    const run = mission();
    run.brief = null;
    run.investigations = [];
    run.candidates = [];
    run.verification = null;
    run.ballots = [];
    run.phase = "plan";
    const html = renderToStaticMarkup(createElement(ResearchOrchestration, { run, sample: false }));
    expect(html).not.toContain('data-recorded="true"');
    expect(html).toContain('data-current="true"');
  });
  it("uses saved bounds for first-run preflight and disables sample execution", () => {
    const run = mission();
    const html = renderToStaticMarkup(
      createElement(RunPreflight, {
        policy: run.policy,
        sample: true,
        pending: false,
        available: true,
        start: () => {},
        settings: () => {},
      }),
    );
    expect(html).toContain(run.policy.horizon);
    expect(html).toContain(String(run.policy.maxCalls));
    expect(html).toContain("No research will execute");
    expect(html).toContain("disabled");
  });
  it("does not inflate missing research coverage", () => {
    const run = mission();
    run.tasks = [];
    run.investigations = [];
    const html = renderToStaticMarkup(
      createElement(ResearchCoverage, { run, sample: false, inspect }),
    );
    expect(html).toContain("0 / 8 areas with findings");
    expect(html.match(/Not investigated/g)).toHaveLength(8);
  });
});
