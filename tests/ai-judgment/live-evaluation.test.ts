import { it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { mkdirSync, writeFileSync, readFileSync, openSync, closeSync } from "node:fs";
import path from "node:path";
import { cases } from "@/evaluation/ai-judgment/cases";
import { createDecisionEvidenceBuilder } from "@/lib/decision-context/v0/builder";
import { makePorts, makeProductContext } from "../decision-context/fixtures";
import { contextFromBundle } from "@/lib/ai-judgment/evidence";
import { newRun, advanceRun } from "@/lib/ai-judgment/runner";
import { configuredProvider, createOpenAIProvider } from "@/lib/ai-judgment/provider";
import { sha256Canonical } from "@/lib/decision-context/v0/canonical";
import { runPolicySchema, type Evidence, type JudgmentRun } from "@/lib/ai-judgment/contracts";

const enabled = process.env.RUN_JUDGMENT_LIVE_EVAL === "I_APPROVE_SYNTHETIC_INFERENCE";
it.skipIf(!enabled)(
  "LIVE capability evaluation: actual provider, capped synthetic evidence, no canned model responses",
  async () => {
    const configuration = configuredProvider();
    if (!configuration)
      throw new Error(
        "LIVE EVALUATION UNAVAILABLE: configure real credentials, approved model routes and valid pricing. No fake provider fallback exists.",
      );
    const budget = Number(process.env.JUDGMENT_EVAL_MAX_MICROUSD);
    if (!Number.isSafeInteger(budget) || budget <= 0 || budget > 100000000)
      throw new Error(
        "Set an explicitly approved total evaluation budget in integer microUSD (at most $100).",
      );
    const perRun = Number(process.env.JUDGMENT_EVAL_RUN_MICROUSD);
    if (!Number.isSafeInteger(perRun) || perRun <= 0 || perRun > budget)
      throw new Error("Set a per-run microUSD allowance within the approved total.");
    const variants = [
      "single_model",
      "workflow",
      "no_memory",
      "no_research",
      "no_challenge",
    ] as const;
    // Sequential admission reserves the entire run ceiling. Unknown outcomes retain the reservation.
    let charged = 0;
    let pendingRun: { id: string; caseId: string; trial: number; variant: string } | null = null;
    const results: {
      caseId: string;
      trial: number;
      variant: string;
      wallMs: number;
      run: JudgmentRun;
    }[] = [];
    const output = path.join(process.cwd(), "reports/ai-judgment/live");
    mkdirSync(output, { recursive: true });
    // Exclusive creation also prevents concurrent processes from resetting the evaluation allowance.
    // Preserve every prior receipt, including a crash's held reservation, before explicit re-admission.
    try {
      closeSync(openSync(path.join(output, "evaluation.json"), "wx"));
    } catch {
      throw new Error(
        "A prior evaluation record exists or cannot be created. Review and reconcile its costs, preserve it in an archive, and explicitly approve a new allowance before another run. Nothing was dispatched.",
      );
    }
    const recordReport = (status: string) =>
      writeFileSync(
        path.join(output, "evaluation.json"),
        JSON.stringify(
          {
            status,
            provenance:
              "Actual OpenAI Responses API; synthetic business inputs; no production access or marketing execution",
            casesHash: sha256Canonical(cases),
            rubricHash: sha256Canonical(
              readFileSync(
                path.join(process.cwd(), "evaluation/ai-judgment/review-rubric.json"),
                "utf8",
              ),
            ),
            modelRoutes: configuration.routes,
            chargedOrHeldMicrousd: charged,
            pendingRun,
            comparisons: cases.map((item) => ({
              caseId: item.id,
              variants: variants.map((variant) => {
                const samples = results.filter(
                  (r) => r.caseId === item.id && r.variant === variant,
                );
                return {
                  variant,
                  trials: samples.length,
                  selectedWork: samples.map(
                    (r) =>
                      r.run.proposal?.candidates.find(
                        (c) => c.id === r.run.proposal?.selection.candidateId,
                      )?.proposedChange ?? null,
                  ),
                  wallMs: samples.map((r) => r.wallMs),
                  charges: samples.map((r) => r.run.spentMicrousd),
                  modelCalls: samples.map((r) => r.run.calls.length),
                  challenges: samples.map((r) => !!r.run.challenge),
                  revisionRounds: samples.map((r) => r.run.revisionRounds),
                  humanCorrectionEffort: "PENDING",
                };
              }),
            })),
            expertReview: "PENDING: transport and contract checks are not marketing quality grades",
            results,
            limits: [
              "No real-world uplift measured",
              "Business research tools use explicit synthetic records",
              "Baseline is the actual unchanged deterministic engine over the same permitted bundle",
              "Single model has the same research tools and mandatory semantic verifier; workflow adds a selective challenge pass",
            ],
          },
          null,
          2,
        ) + "\n",
      );
    recordReport("running");
    try {
      for (const item of cases)
        for (let trial = 1; trial <= 2; trial++)
          for (const variant of variants) {
            if (charged + perRun > budget)
              throw new Error(
                "Evaluation allowance exhausted. Partial actual results are saved; do not interpret them as a complete comparison.",
              );
            const now = new Date().toISOString();
            const facts = item.facts.map((value, i) => ({
              record_id: `${item.id}:fact:${i}`,
              key: `${item.business}:fact:${i}`,
              value,
              authority: "VERIFIED_FIRST_PARTY",
              source_id: `${item.id}:scenario`,
              source_date: now,
            }));
            const product = makeProductContext({
              facts,
              professional_conflicts: [],
              professional_unresolved_relationships: [],
            });
            const cleanProduct = {
              ...product,
              partitions: { ...product.partitions, unknowns: [], directives: [], hypotheses: [] },
            };
            const bundle = await createDecisionEvidenceBuilder(
              makePorts({ product: cleanProduct, measurement: null }),
            ).build({
              businessId: product.business_id,
              task: "Synthetic marketing recommendation evaluation",
              query: item.question,
              requestedUses: ["GROWTH_DIAGNOSIS", "EXPERIMENT_ANALYSIS"],
              measurementSnapshotId: null,
            });
            const c = contextFromBundle(bundle, [], now, 30);
            const evidence = (id: string, content: string, kind: Evidence["kind"]): Evidence => ({
              id,
              kind,
              content,
              tenantId: c.tenantId,
              businessId: c.businessId,
              sourceId: `${item.id}:study`,
              sourceVersion: "synthetic-v1",
              dependenceKey: `${item.id}:study`,
              sourceDate: now,
              retrievedAt: now,
              validUntil: null,
              locator: `synthetic://${item.id}/${id}`,
              limitations: [
                "Explicit synthetic case input; not a real outcome or transferable causal result",
              ],
            });
            if (item.memory)
              c.evidence.push(evidence(`${item.id}:memory`, item.memory, "reviewed_observation"));
            const policy = runPolicySchema.parse({
              version: 1,
              enabled: true,
              consentVersion: "explicit-synthetic-live-evaluation.1",
              approvedModels: configuration.routes.map((r) => r.model),
              maxRunMicrousd: perRun,
              dailyMicrousd: budget,
              maxCalls: 6,
              maxResearch: 2,
              deadlineSeconds: 600,
              memoryMaxAgeDays: 30,
            });
            const id = crypto.randomUUID();
            let run = newRun({
              id,
              operationId: id,
              actorId: "10000000-0000-4000-8000-000000000004",
              question: item.question,
              context: c,
              policy,
              now,
              routes: configuration.routes,
              mode: variant === "single_model" ? "single_model" : "workflow",
              ablations: {
                memory: variant !== "no_memory",
                research: variant !== "no_research",
                challenge: variant !== "no_challenge",
              },
            });
            const start = Date.now();
            charged += perRun;
            pendingRun = { id, caseId: item.id, trial, variant };
            recordReport("running; next inference reservation held");
            for (let task = 0; task < 12 && run.status === "active"; task++)
              run = await advanceRun(run, {
                provider: createOpenAIProvider(configuration),
                routes: configuration.routes,
                authorize: async () => ({
                  policy,
                  sourceKey: c.sourceKey,
                  executionKey: c.executionKey,
                }),
                retrieve: async () => ({
                  evidence: item.research
                    ? [evidence(`${item.id}:research`, item.research, "business_fact")]
                    : [],
                  limitation: item.research
                    ? "Explicit synthetic permitted source, not live customer research"
                    : "No permitted evidence exists for this case; unknowns remain",
                }),
              });
            charged +=
              (run.status === "external_outcome_unknown" ? perRun : run.spentMicrousd) - perRun;
            pendingRun = null;
            results.push({ caseId: item.id, trial, variant, wallMs: Date.now() - start, run });
            recordReport("running");
            if (run.status === "external_outcome_unknown")
              throw new Error("Unknown provider outcome; cost remains held. No automatic retry.");
            expect(run.status, `${item.id}/${variant}: ${run.stopReason}`).toBe("ready_for_review");
            expect(run.calls.length).toBeGreaterThanOrEqual(2);
            expect(
              run.calls.every(
                (c) =>
                  c.status === "completed" &&
                  c.providerResponseId?.startsWith("resp_") &&
                  (c.inputTokens ?? 0) > 0 &&
                  (c.outputTokens ?? 0) > 0,
              ),
            ).toBe(true);
          }
      expect(new Set(results.map((r) => sha256Canonical(r.run.proposal))).size).toBeGreaterThan(1);
      recordReport("transport-and-contract-checks-passed; independent marketing review pending");
    } catch (error) {
      recordReport("incomplete-or-failed; inspect actual receipts and stopping reasons");
      throw error;
    }
  },
  7_200_000,
);
