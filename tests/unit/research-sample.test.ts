import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { investigationSchema } from "@/lib/research-engine/contracts";
import { marketFindingHistory, marketWorkspaceView } from "@/lib/research-engine/market-workspace";
import { researchEngineSample } from "@/lib/research-engine/sample";

describe("illustrative research preview fixtures", () => {
  it("provides distinct market and customer scopes with linked opportunities", () => {
    const run = researchEngineSample().runs[0];
    const market = marketWorkspaceView(run, "market");
    const customers = marketWorkspaceView(run, "customers");
    expect(market.coverage).toEqual([
      { capability: "market", findings: 4 },
      { capability: "distribution", findings: 4 },
    ]);
    expect(customers.coverage).toEqual([
      { capability: "customers", findings: 4 },
      { capability: "offer", findings: 2 },
    ]);
    expect(new Set(market.findings.map((finding) => finding.claim.kind))).toEqual(
      new Set(["observation", "source_claim", "interpretation", "assumption", "prediction"]),
    );
    for (const view of [market, customers]) {
      expect(view.opportunities.map((candidate) => candidate.id)).toEqual([
        "activation",
        "feedback",
      ]);
      expect(view.gaps.length).toBeGreaterThan(0);
      expect(view.findings.every((finding) => finding.unavailable.length === 0)).toBe(true);
    }
    expect(
      customers.findings.every(
        (finding) => !market.findings.some((other) => other.id === finding.id),
      ),
    ).toBe(true);
  });

  it("preserves valid references and explicit source limitations in every snapshot", () => {
    for (const run of researchEngineSample().runs) {
      const evidenceIds = new Set(run.context.evidence.map((record) => record.id));
      const candidateIds = new Set(run.candidates.map((candidate) => candidate.id));
      expect(evidenceIds.size).toBe(run.context.evidence.length);
      expect(new Set(run.tasks.map((task) => task.id)).size).toBe(run.tasks.length);
      for (const record of run.context.evidence) {
        expect(record.content).toMatch(/illustrative/i);
        expect(record.locator).toMatch(/illustrative/i);
        expect(record.limitations.length).toBeGreaterThan(0);
        expect(record.tenantId).toBe("sample");
        expect(record.businessId).toBe("sample");
        expect(Date.parse(record.retrievedAt)).toBeLessThanOrEqual(Date.parse(run.createdAt));
      }
      for (const investigation of run.investigations) {
        const { taskId, ...output } = investigation;
        expect(investigationSchema.safeParse(output).success).toBe(true);
        expect(run.tasks.some((task) => task.id === taskId)).toBe(true);
        for (const claim of investigation.claims) {
          expect(claim.limitations.some((limitation) => /synthetic/i.test(limitation))).toBe(true);
          expect(claim.evidenceIds.length).toBeGreaterThan(0);
          for (const id of [...claim.evidenceIds, ...claim.opposingEvidenceIds])
            expect(evidenceIds.has(id), `${run.id}: ${id}`).toBe(true);
          expect(claim).not.toHaveProperty("confidence");
          expect(claim).not.toHaveProperty("impact");
        }
      }
      for (const item of [...run.tasks, ...run.candidates, ...(run.verification?.findings ?? [])])
        for (const id of item.evidenceIds) expect(evidenceIds.has(id), id).toBe(true);
      for (const ranking of run.ranking) expect(candidateIds.has(ranking.candidateId)).toBe(true);
      for (const ballot of run.ballots)
        for (const judgment of ballot.judgments) {
          expect(candidateIds.has(judgment.candidateId)).toBe(true);
          for (const id of judgment.evidenceIds) expect(evidenceIds.has(id)).toBe(true);
        }
    }
  });

  it("offers six unique chronological fixture cycles with varied finding counts", () => {
    const { runs } = researchEngineSample();
    expect(runs).toHaveLength(6);
    expect(new Set(runs.map((run) => run.id)).size).toBe(6);
    for (const run of runs) expect(z.uuid().safeParse(run.id).success).toBe(true);
    expect(runs.map((run) => run.createdAt)).toEqual(
      runs
        .map((run) => run.createdAt)
        .sort()
        .reverse(),
    );
    const market = marketFindingHistory(runs, "market");
    const customers = marketFindingHistory(runs, "customers");
    expect(market.map((point) => point.findings)).toEqual([2, 4, 3, 6, 7, 8]);
    expect(customers.map((point) => point.findings)).toEqual([1, 2, 4, 3, 5, 6]);
    expect(market.at(-1)?.id).toBe(runs[0].id);
    expect(market.map((point) => point.at)).toEqual(market.map((point) => point.at).sort());
  });

  it("keeps execution disabled and economics unquantified without provider receipts", () => {
    const view = researchEngineSample();
    expect(view.available).toBe(false);
    expect(view.policy).toBeNull();
    expect(view.reason).toMatch(/illustrative/i);
    for (const run of view.runs) {
      expect(run.policy.enabled).toBe(false);
      expect(run.policy.approvedModels).toEqual([]);
      expect(run.policy.publicSources).toEqual([]);
      expect(run.spentMicrousd).toBe(0);
      expect(run.handoffs).toEqual([]);
      for (const task of run.tasks) {
        expect(task.route).toBeNull();
        expect(task.receipt).toBeNull();
        expect(task.reservedMicrousd).toBe(0);
        expect(task.operationId).toBe("sample-not-executed");
        expect(task.sourceUrls).toEqual([]);
      }
      for (const candidate of run.candidates) {
        expect(candidate.scenarios).toEqual([]);
        expect(candidate.unquantifiedReason).toBeTruthy();
      }
    }
  });

  it("does not share mutable fixture records between calls or historical cycles", () => {
    const view = researchEngineSample();
    view.runs[0].investigations[1].gaps.push("Mutation from a test");
    view.runs[0].context.evidence[0].content = "Changed";
    view.runs[0].policy.enabled = true;
    expect(view.runs[1].investigations[1].gaps).not.toContain("Mutation from a test");
    expect(view.runs[1].context.evidence[0].content).not.toBe("Changed");
    expect(view.runs[1].policy.enabled).toBe(false);
    const fresh = researchEngineSample().runs[0];
    expect(fresh.investigations[1].gaps).not.toContain("Mutation from a test");
    expect(fresh.context.evidence[0].content).not.toBe("Changed");
    expect(fresh.policy.enabled).toBe(false);
  });

  it("exposes the fixture only through preview page imports", () => {
    const app = path.join(process.cwd(), "app");
    const callers = readdirSync(app, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
      .map((entry) => path.join(entry.parentPath, entry.name))
      .filter((file) => /research-engine\/sample["']/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(app, file).replaceAll("\\", "/"));
    expect(callers.length).toBeGreaterThan(0);
    expect(callers.every((file) => file.startsWith("preview/"))).toBe(true);
  });
});
