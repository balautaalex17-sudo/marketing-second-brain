import { describe, expect, it, vi } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
vi.mock("server-only", () => ({}));
import {
  newResearchRun,
  advancePhase,
  reserveWave,
  executeWave,
  mergeResearchEvidence,
} from "@/lib/research-engine/engine";
import { researchEngineSample } from "@/lib/research-engine/sample";
import { processResearchWave, type ResearchStore } from "@/lib/research-engine/worker";
import { experimentProposal } from "@/lib/research-engine/handoff";
import { researchGraph } from "@/lib/research-engine/projection";
import { rankCandidates, netProfit, portfolioConflicts } from "@/lib/research-engine/evaluation";
import { parseResearchRun } from "@/lib/research-engine/storage";
import type { ModelRoute } from "@/lib/ai-judgment/contracts";
import type { ModelRequest, ModelResponse } from "@/lib/ai-judgment/provider";
import type { ResearchRun } from "@/lib/research-engine/contracts";
import { researchSample } from "@/lib/research/sample";
import { applyCommand } from "@/lib/execution/workflow";

const now = "2026-10-03T10:00:00.000Z";
const routes: ModelRoute[] = ["openai", "anthropic"].map((provider) => ({
  provider: provider as ModelRoute["provider"],
  model: `${provider}-fixture`,
  capabilities: ["reasoning", "structured_output"],
  evaluatedTasks: ["diagnose", "assess"],
  maxInputTokens: 200000,
  maxOutputTokens: 10000,
  inputUsdPerMillion: 0,
  outputUsdPerMillion: 0,
  pricingValidUntil: "2027-01-01T00:00:00.000Z",
  reference: "https://example.com/fixture",
}));
function fixture() {
  const sample = researchEngineSample().runs[0];
  const scope = {
    tenantId: "10000000-0000-4000-8000-000000000001",
    businessId: "20000000-0000-4000-8000-000000000001",
  };
  const context = {
    ...sample.context,
    ...scope,
    evidence: sample.context.evidence.map((e) => ({ ...e, ...scope })),
  };
  return newResearchRun({
    id: "30000000-0000-4000-8000-000000000001",
    actorId: sample.actorId,
    now,
    triggerKey: "fixture-only",
    context,
    policy: {
      ...sample.policy,
      enabled: true,
      approvedModels: routes.map((r) => r.model),
      maxRefinements: 0,
    },
  });
}
function response(request: ModelRequest, followup = false): ModelResponse {
  const data = request.data as {
    candidates?: { id: string }[];
    assignment: { capability: string };
    scenario?: string;
  };
  const key = request.operationId.split(":").at(-1)!;
  const sample = researchEngineSample().runs[0];
  let output: unknown;
  if (key === "plan")
    output = {
      ...sample.brief,
      tasks: [
        {
          id: "customer",
          capability: "customers",
          question: "Which customer uncertainty matters?",
          evidenceIds: ["sample-feedback"],
          sourceUrls: [],
          completionCriteria: "Identify an evidence-bound demand question.",
        },
        {
          id: "economics",
          capability: "economics",
          question: "Which economic inputs are missing?",
          evidenceIds: ["sample-activation"],
          sourceUrls: [],
          completionCriteria: "Do not infer unobserved economics.",
        },
      ],
    };
  else if (key.startsWith("investigate") || key.startsWith("followup"))
    output = { ...sample.investigations[0], taskId: undefined };
  else if (key.startsWith("ideas") || key.startsWith("refine")) {
    const candidate = Object.fromEntries(
      Object.entries(
        sample.candidates[data.assignment.capability === "independent alternatives" ? 1 : 0],
      ).filter(([key]) => !["version", "authorTaskId", "hash"].includes(key)),
    );
    output = {
      candidates: [
        { ...candidate, id: key.startsWith("refine") ? data.candidates![0].id : candidate.id },
      ],
    };
  } else if (key.startsWith("verify"))
    output = {
      findings: data.candidates!.map((c) => ({
        candidateId: c.id,
        evidenceIds: ["sample-activation"],
        status: "mixed",
        rationale: "Observed measurement gap; effect remains untested.",
        objections: ["Paid conversion is unknown."],
        missingEvidence: ["Baseline"],
      })),
      contradictions: [],
    };
  else
    output = {
      judgments: data.candidates!.map((c) => ({
        candidateId: c.id,
        rank: c.id.includes("ideas-value") ? 1 : 2,
        commercialAttractiveness: "Unquantified",
        evidenceStrength: "Mixed",
        testPriority: "Test before investment",
        rationale: "Measurement first",
        evidenceIds: ["sample-activation"],
        objections: ["Unknown effect"],
      })),
      materialUncertainty: followup ? "Which input changes the decision?" : null,
      followupQuestion: followup
        ? "Check whether delivery capacity changes the cheapest test."
        : null,
    };
  if (key.startsWith("investigate") || key.startsWith("followup"))
    output = Object.fromEntries(
      Object.entries(output as Record<string, unknown>).filter(([key]) => key !== "taskId"),
    );
  return {
    output,
    responseId: `fixture-response-${key}`,
    model: request.route.model,
    inputTokens: 100,
    outputTokens: 100,
  };
}
function memoryStore(initial = fixture()) {
  let saved = structuredClone(initial),
    lease: string | null = null;
  const history: ResearchRun[] = [];
  const store: ResearchStore = {
    read: async () => structuredClone(saved),
    claim: async (run, nextLease) => {
      if (lease || saved.revision !== run.revision) throw new Error("Lease already held");
      lease = nextLease;
      return structuredClone(saved);
    },
    save: async (run, currentLease, release) => {
      if (lease !== currentLease) throw new Error("Lease mismatch");
      saved = {
        ...structuredClone(run),
        revision: saved.revision + 1,
        status: saved.status === "cancelled" ? "cancelled" : run.status,
      };
      history.push(structuredClone(saved));
      if (release) lease = null;
      return structuredClone(saved);
    },
  };
  return {
    store,
    history,
    read: () => saved,
    cancel: () => {
      saved.status = "cancelled";
    },
  };
}
async function complete(followup = false) {
  const initial = fixture();
  initial.policy.maxRefinements = followup ? 1 : 0;
  const memory = memoryStore(initial);
  const requests: ModelRequest[] = [];
  for (let wave = 0; wave < 40 && memory.read().status === "active"; wave++) {
    await processResearchWave(initial.id, {
      store: memory.store,
      routes,
      now: () => now,
      provider: () => ({
        generate: async (req) => {
          expect(
            memory.history
              .at(-1)
              ?.tasks.some((t) => t.operationId === req.operationId && t.status === "running"),
          ).toBe(true);
          requests.push(req);
          return response(req, followup);
        },
      }),
    });
  }
  return { run: memory.read(), requests, memory };
}

describe("research intelligence workflow, disposable providers only", () => {
  it("persists a full investigation, independent ideas, source review, balanced cross-family evaluations and draft experiment", async () => {
    const { run, requests, memory } = await complete();
    expect(run.status).toBe("ready");
    expect(run.phase).toBe("complete");
    expect(run.investigations).toHaveLength(2);
    expect(run.candidates).toHaveLength(2);
    expect(run.ballots).toHaveLength(8);
    expect(run.ranking[0].candidateId).toContain("ideas-value");
    expect(run.ranking[0].familyCount).toBe(2);
    expect(requests).toHaveLength(14);
    expect(memory.history.length).toBeGreaterThan(10);
    const plan = experimentProposal(run, run.candidates[0].id, 1);
    expect(plan.budget.lifetimeMinor).toBe(0);
    expect(plan.prerequisitesResolved).toBe(false);
    expect(plan.evidence.length).toBeGreaterThan(0);
    const record = applyCommand(
      null,
      { type: "create", workType: "experiment", plan },
      {
        id: run.actorId,
        tenantId: run.tenantId,
        businessId: run.businessId,
        role: "owner",
        mode: "authenticated",
      },
      crypto.randomUUID(),
      crypto.randomUUID(),
      now,
    );
    expect(record.state).toBe("draft");
    expect(record.versions[0].plan.decisionId).toContain(run.id);
    expect(parseResearchRun(run, run)).toEqual(run);
    if (process.env.WRITE_RESEARCH_DB_FIXTURE === "1") {
      const directory = path.join(process.cwd(), "reports/research-engine");
      mkdirSync(directory, { recursive: true });
      writeFileSync(
        path.join(directory, "persisted-run-fixture.json"),
        JSON.stringify(
          {
            provenance:
              "Disposable scripted providers only. Produced by the actual research worker, validators and experiment workflow. No real model or business performance is implied.",
            initial: fixture(),
            history: memory.history,
            run,
            proposal: record,
          },
          null,
          2,
        ) + "\n",
      );
    }
  });
  it("keeps initial generators independent and judges blind to authors and previous ballots", async () => {
    const { requests } = await complete();
    const ideas = requests.filter((r) => r.operationId.includes(":ideas-"));
    for (const request of ideas) expect(request.data).not.toHaveProperty("candidates");
    const judges = requests.filter((r) => r.operationId.includes(":judge-"));
    for (const request of judges) {
      expect(request.data).not.toHaveProperty("ballots");
      expect(JSON.stringify(request.data)).not.toContain("authorTaskId");
    }
    const first = (judges[0].data as { candidates: { id: string }[] }).candidates.map((c) => c.id);
    const swapped = (judges[1].data as { candidates: { id: string }[] }).candidates.map(
      (c) => c.id,
    );
    expect(swapped).toEqual([...first].reverse());
  });
  it("versions targeted refinements and excludes old packets from current rankings", async () => {
    const { run } = await complete(true);
    expect(run.status).toBe("ready");
    expect(run.refinementRound).toBe(1);
    expect(run.candidateHistory).toHaveLength(1);
    expect(run.ballots).toHaveLength(16);
    expect(new Set(run.ballots.map((b) => b.packetHash)).size).toBe(2);
    expect(run.ranking.every((r) => r.evaluations === 8)).toBe(true);
    expect(run.tasks.find((t) => t.phase === "refine")?.question).toContain("delivery capacity");
  });
  it("enforces hard call and cost limits before dispatch", () => {
    const run = fixture();
    run.policy.maxRunMicrousd = 1;
    expect(
      reserveWave(
        run,
        routes.map((r) => ({ ...r, inputUsdPerMillion: 1, outputUsdPerMillion: 1 })),
        now,
      ).status,
    ).toBe("budget_reached");
    run.policy.maxCalls = 0;
    expect(reserveWave(run, routes, now).status).toBe("budget_reached");
  });
  it("never marks part of a rejected batch as dispatched", async () => {
    const { run } = await complete();
    run.status = "active";
    run.phase = "ideate";
    run.tasks = run.tasks
      .filter((task) => task.phase === "ideate")
      .map((task) => ({
        ...task,
        status: "pending",
        operationId: "",
        route: null,
        reservedMicrousd: 0,
        receipt: null,
      }));
    run.policy.concurrency = 2;
    run.policy.maxRunMicrousd = 300_000;
    const blocked = reserveWave(
      run,
      routes.map((route) => ({ ...route, inputUsdPerMillion: 1, outputUsdPerMillion: 1 })),
      now,
    );
    expect(blocked.status).toBe("budget_reached");
    expect(
      blocked.tasks.every((task) => task.status === "pending" && task.operationId === ""),
    ).toBe(true);
    expect(blocked.tasks.every((task) => task.reservedMicrousd === 0)).toBe(true);
    run.policy.maxCalls = 1;
    const calls = reserveWave(run, routes, now);
    expect(calls.tasks.every((task) => task.operationId === "")).toBe(true);
  });
  it("holds the allowance for invalid provider usage and retains rejected output", async () => {
    for (const invalid of [
      { inputTokens: -1 },
      { model: "unapproved-model" },
      { outputTokens: 200000 },
      { responseId: "" },
    ]) {
      const reserved = reserveWave(fixture(), routes, now);
      const run = await executeWave(reserved, {
        authorize: async () => {},
        now: () => now,
        provider: () => ({ generate: async (req) => ({ ...response(req), ...invalid }) }),
      });
      expect(run.status).toBe("external_outcome_unknown");
      expect(run.tasks[0].receipt).toBeNull();
      expect(run.tasks[0].unreconciledReceipt).toBeTruthy();
      expect(run.tasks[0].output).toBeTruthy();
    }
    const malformed = await executeWave(reserveWave(fixture(), routes, now), {
      authorize: async () => {},
      now: () => now,
      provider: () => ({
        generate: async (req) => ({
          ...response(req),
          output: { invalid: "Preserve this response for inspection" },
        }),
      }),
    });
    expect(malformed.status).toBe("needs_evidence");
    expect(malformed.tasks[0].output).toEqual({ invalid: "Preserve this response for inspection" });
    expect(malformed.tasks[0].receipt).not.toBeNull();
  });
  it("stops uncertain calls without blind retries", async () => {
    const memory = memoryStore();
    const generate = vi.fn(async () => {
      throw new Error("transport lost");
    });
    const deps = { store: memory.store, routes, now: () => now, provider: () => ({ generate }) };
    await processResearchWave(fixture().id, deps);
    await processResearchWave(fixture().id, deps);
    expect(memory.read().status).toBe("external_outcome_unknown");
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it("cancellation stops subsequent waves and cannot be overwritten by a late result", async () => {
    const memory = memoryStore();
    const generate = vi.fn(async (req: ModelRequest) => {
      memory.cancel();
      return response(req);
    });
    await processResearchWave(fixture().id, {
      store: memory.store,
      routes,
      now: () => now,
      provider: () => ({ generate }),
    });
    expect(memory.read().status).toBe("cancelled");
    await processResearchWave(fixture().id, {
      store: memory.store,
      routes,
      provider: () => ({ generate }),
    });
    expect(generate).toHaveBeenCalledTimes(1);
  });
  it("rejects fabricated references and preserves charged malformed-output receipts", async () => {
    const reserved = reserveWave(fixture(), routes, now);
    const run = await executeWave(reserved, {
      authorize: async () => {},
      now: () => now,
      provider: () => ({
        generate: async (req) => {
          const result = response(req);
          (result.output as { stageEvidenceIds: string[] }).stageEvidenceIds = ["invented-source"];
          return result;
        },
      }),
    });
    expect(run.status).toBe("needs_evidence");
    expect(run.tasks[0].receipt?.responseId).toBeTruthy();
    expect(run.brief).toBeNull();
  });
  it("rejects foreign evidence and scope on saved reads", () => {
    const run = fixture();
    expect(() =>
      mergeResearchEvidence(run, [{ ...run.context.evidence[0], tenantId: "another-tenant" }]),
    ).toThrow(/another business/);
    expect(() => parseResearchRun(run, { ...run, businessId: "another-business" })).toThrow(
      /outside/,
    );
  });
  it("does not allow more samples from one family to dominate a ranking", () => {
    const run = researchEngineSample().runs[0];
    const opposing = {
      ...run.ballots[1],
      judgments: run.ballots[1].judgments.map((j) => ({ ...j, rank: j.rank === 1 ? 2 : 1 })),
    };
    const ranks = rankCandidates(
      run.candidates,
      [...Array.from({ length: 10 }, () => run.ballots[0]), opposing],
      run.packetHash!,
    );
    expect(ranks[0].medianRank).toBe(1.5);
    expect(ranks[0].topShare).toBe(0.5);
    expect(ranks[1].medianRank).toBe(1.5);
  });
  it("compares close contenders in both orders without polluting portfolio ranks", async () => {
    let { run } = await complete();
    const third = {
      ...run.candidates[1],
      id: "third-candidate",
      title: "A third illustrative alternative",
    };
    run.candidates.push(third);
    run.verification!.findings.push({ ...run.verification!.findings[1], candidateId: third.id });
    run.status = "active";
    run.phase = "verify";
    run.refinementRound = 1;
    run = advancePhase(run, routes);
    const requests: ModelRequest[] = [];
    while (run.status === "active") {
      run = reserveWave(run, routes, now);
      if (run.status !== "active") break;
      run = await executeWave(run, {
        authorize: async () => {},
        now: () => now,
        provider: () => ({
          generate: async (request) => {
            requests.push(request);
            return response(request);
          },
        }),
      });
      run = advancePhase(run, routes);
    }
    expect(run.status).toBe("ready");
    const pairs = requests.filter((request) => request.operationId.includes(":pair-"));
    expect(pairs).toHaveLength(4);
    const ids = (request: ModelRequest) =>
      (request.data as { candidates: { id: string }[] }).candidates.map(
        (candidate) => candidate.id,
      );
    expect(ids(pairs[1])).toEqual([...ids(pairs[0])].reverse());
    expect(run.ranking.every((rank) => rank.evaluations === 8)).toBe(true);
    expect(
      run.ballots.filter(
        (ballot) => ballot.packetHash === run.packetHash && ballot.comparison === "pairwise",
      ),
    ).toHaveLength(4);
  });
  it("treats identical retrieved copies as one evidence origin", () => {
    const run = fixture();
    const source = run.context.evidence.find((e) => e.kind === "public_source")!;
    mergeResearchEvidence(run, [
      { ...source, id: "syndicated-copy", dependenceKey: "another-site" },
    ]);
    expect(run.context.evidence.find((e) => e.id === "syndicated-copy")?.dependenceKey).toBe(
      source.dependenceKey,
    );
    expect(() =>
      parseResearchRun({ ...run, candidates: [{ id: "broken-record" }] }, run),
    ).toThrow();
  });
  it("keeps insufficient evidence unranked and reports overlap without adding upside", () => {
    const run = researchEngineSample().runs[0];
    const ballot = {
      ...run.ballots[0],
      judgments: run.ballots[0].judgments.map((j) => ({ ...j, rank: null })),
    };
    expect(rankCandidates(run.candidates, [ballot], run.packetHash!)[0].medianRank).toBeNull();
    expect(portfolioConflicts(run.candidates)).toHaveLength(1);
  });
  it("counts costs once and rejects duplicate cost identities", () => {
    const scenario = {
      name: "base" as const,
      currency: "EUR",
      horizon: "90 days",
      incrementalRevenue: 100,
      costs: [
        {
          id: "delivery",
          category: "delivery" as const,
          description: "Delivery",
          amount: 30,
          evidenceIds: [],
        },
      ],
      assumptions: [],
      evidenceIds: [],
      limitations: "Scenario only",
    };
    expect(netProfit(scenario)).toBe(70);
    expect(() => netProfit({ ...scenario, costs: [...scenario.costs, ...scenario.costs] })).toThrow(
      /twice/,
    );
  });
  it("adds graph evidence and hypotheses without promoting generated ideas to knowledge", () => {
    const run = researchEngineSample().runs[0];
    const context = researchSample().context;
    const graph = researchGraph(context, [run]);
    const added = graph.records.filter((r) => r.id.startsWith("engine:"));
    expect(added.length).toBeGreaterThan(3);
    expect(added.some((r) => r.kind === "knowledge")).toBe(false);
    expect(graph.edges.some((e) => e.label === "supports")).toBe(true);
    expect(researchGraph(graph, [run])).toEqual(graph);
  });
  it("reuses completed checkpoints rather than executing tasks twice", async () => {
    const { run } = await complete();
    const memory = memoryStore(run);
    const generate = vi.fn();
    await processResearchWave(run.id, {
      store: memory.store,
      routes,
      provider: () => ({ generate }),
    });
    expect(generate).not.toHaveBeenCalled();
    expect(advancePhase(run, routes)).toEqual(run);
  });
  it("never offers a draft experiment for an unevaluated or different candidate version", () => {
    const run = researchEngineSample().runs[0];
    expect(() =>
      experimentProposal({ ...run, phase: "investigate" }, run.candidates[0].id, 1),
    ).toThrow();
    expect(() => experimentProposal(run, run.candidates[0].id, 2)).toThrow();
  });
  it("saves illustrative proposals only in the demo reporting scope", () => {
    const run = researchEngineSample().runs[0];
    const plan = experimentProposal(run, run.candidates[0].id, 1, "demo");
    const actor = {
      id: run.actorId,
      tenantId: run.tenantId,
      businessId: run.businessId,
      role: "owner" as const,
      mode: "demo" as const,
    };
    const record = applyCommand(
      null,
      { type: "create", workType: "experiment", plan },
      actor,
      crypto.randomUUID(),
      crypto.randomUUID(),
      now,
    );
    expect(record.mode).toBe("demo");
    expect(record.versions[0].plan.scope.status).toBe("synthetic");
    expect(() =>
      applyCommand(
        null,
        { type: "create", workType: "experiment", plan },
        { ...actor, mode: "authenticated" },
        crypto.randomUUID(),
        crypto.randomUUID(),
        now,
      ),
    ).toThrow(/scope/);
  });
});
