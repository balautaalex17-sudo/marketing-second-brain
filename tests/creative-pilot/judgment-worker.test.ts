import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { processJudgmentTask, type JudgmentWorkerStore } from "@/lib/ai-judgment/worker";
import { newRun } from "@/lib/ai-judgment/runner";
import { compileGuidedWork } from "@/lib/ai-judgment/compiler";
import {
  context,
  proposal,
  assessment,
  route,
  policy,
  actorId,
  runId,
} from "../ai-judgment/fixtures";
it("runs all judgment steps without browser requests and carries the explicit engine choice into existing work", async () => {
  const p = proposal();
  p.candidates.find(
    (candidate) => candidate.id === p.selection.candidateId,
  )!.executionBrief.format = "svg";
  let run = newRun({
    id: runId,
    operationId: runId,
    actorId,
    question: "Choose a useful private action",
    context: context(),
    policy,
    now: new Date().toISOString(),
    routes: [route],
  });
  let activeLease: string | null = null;
  const store: JudgmentWorkerStore = {
    read: async () => structuredClone(run),
    claim: async (_, revision, lease) => {
      expect(activeLease).toBeNull();
      expect(revision).toBe(run.revision);
      activeLease = lease;
      return structuredClone(run);
    },
    finish: async (_, revision, lease, next) => {
      expect(lease).toBe(activeLease);
      expect(revision).toBe(run.revision);
      activeLease = null;
      run = { ...next, revision: revision + 1 };
      return structuredClone(run);
    },
  };
  const provider = {
    generate: vi.fn(async (request: { task: string }) => ({
      output: request.task === "diagnose" ? p : assessment(p),
      responseId: "synthetic-response",
      model: route.model,
      inputTokens: 100,
      outputTokens: 200,
    })),
  };
  for (let step = 0; step < 12 && run.status === "active"; step++)
    await processJudgmentTask(run.id, {
      store,
      provider,
      routes: [route],
      retrieve: async () => ({ evidence: [], limitation: "No extra fixture records" }),
    });
  expect(run.status).toBe("ready_for_review");
  expect(provider.generate).toHaveBeenCalledTimes(2);
  const work = compileGuidedWork(
    run,
    {
      id: actorId,
      tenantId: run.tenantId,
      businessId: run.businessId,
      role: "owner",
      mode: "authenticated",
    },
    new Date().toISOString(),
  );
  expect(work.versions[0].plan.assets[0].creative?.input.spec.engine).toBe("svg");
  expect(work.state).toBe("draft");
  await processJudgmentTask(run.id, { store, provider, routes: [route] });
  expect(provider.generate).toHaveBeenCalledTimes(2);
});
