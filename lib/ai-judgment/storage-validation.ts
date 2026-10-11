import { z } from "zod";
import {
  JUDGMENT_VERSION,
  PROMPT_VERSION,
  POLICY_VERSION,
  proposalSchema,
  assessmentSchema,
  researchSchema,
  runPolicySchema,
  modelRouteSchema,
  type JudgmentRun,
} from "./contracts";

const s = z.string();
const list = z.array(s);
const evidence = z
  .object({
    id: s,
    sourceId: s,
    sourceVersion: s,
    dependenceKey: s,
    kind: z.enum([
      "business_fact",
      "hypothesis",
      "directive",
      "measurement",
      "professional_prior",
      "reviewed_observation",
      "result_observation",
      "public_source",
    ]),
    content: s,
    sourceDate: s.nullable(),
    retrievedAt: s,
    validUntil: s.nullable(),
    locator: s,
    limitations: list,
    tenantId: s,
    businessId: s,
  })
  .strict();
const schema = z
  .object({
    version: z.literal(JUDGMENT_VERSION),
    id: z.uuid(),
    operationId: z.uuid(),
    actorId: z.uuid(),
    agentProvider: z.enum(["chatgpt", "claude"]).optional(),
    tenantId: z.uuid(),
    businessId: z.uuid(),
    revision: z.number().int().nonnegative(),
    question: s,
    context: z
      .object({
        tenantId: s,
        businessId: s,
        sourceKey: s,
        executionKey: s,
        executionRevision: s,
        evidence: z.array(evidence),
        omitted: z.array(z.object({ id: s, reason: s })),
        conflicts: z.array(z.unknown()),
        measurementLimits: z.array(z.unknown()),
        baseline: z.object({
          status: s,
          primaryBottleneck: s,
          nextStep: s,
          heuristicWeight: z.number().nullable(),
          hash: s,
        }),
        sourceRevisions: z.object({ product: s, professional: s }).nullable(),
        measurementSnapshotId: s.nullable(),
      })
      .strict(),
    policy: runPolicySchema,
    promptVersion: z.enum([PROMPT_VERSION, "marketing-strategist.2026-09-13.1"]),
    policyVersion: z.literal(POLICY_VERSION),
    mode: z.enum(["workflow", "single_model"]),
    ablations: z.object({ memory: z.boolean(), research: z.boolean(), challenge: z.boolean() }),
    status: z.enum([
      "active",
      "ready_for_review",
      "needs_revision",
      "budget_reached",
      "cancelled",
      "unavailable",
      "failed",
      "external_outcome_unknown",
      "stale_context",
    ]),
    phase: z.enum(["diagnose", "research", "challenge", "revise", "assess", "complete"]),
    createdAt: s,
    deadline: s,
    supersedesRunId: z.uuid().nullable(),
    proposal: proposalSchema.nullable(),
    proposalHistory: z.array(proposalSchema).max(4),
    assessment: assessmentSchema.nullable(),
    challenge: assessmentSchema.nullable(),
    research: z.array(
      z.object({
        request: researchSchema,
        status: z.enum(["retrieved", "unavailable", "duplicate"]),
        evidenceIds: list,
        limitation: s,
        retrievedAt: s,
      }),
    ),
    calls: z
      .array(
        z.object({
          operationId: s,
          route: modelRouteSchema,
          task: z.enum(["diagnose", "research", "challenge", "revise", "assess", "complete"]),
          model: s,
          providerResponseId: s.nullable(),
          inputTokens: z.number().int().nonnegative().nullable(),
          outputTokens: z.number().int().nonnegative().nullable(),
          reservedMicrousd: z.number().int().nonnegative(),
          chargedMicrousd: z.number().int().nonnegative(),
          durationMs: z.number().nonnegative(),
          status: z.enum(["completed", "failed", "unknown"]),
          promptVersion: s,
        }),
      )
      .max(8),
    spentMicrousd: z.number().int().nonnegative(),
    revisionRounds: z.number().int().nonnegative(),
    repairAttempts: z.number().int().min(0).max(1),
    stopReason: s,
    nextStep: z.object({
      owner: z.enum(["operator", "administrator", "system"]),
      action: s,
      resolvesWhen: s,
    }),
    preparedRecordId: z.uuid().nullable(),
    ledgerExperimentId: z.uuid().nullable(),
    cacheKey: s,
  })
  .strict();
export function parseRun(
  value: unknown,
  scope: { tenantId: string; businessId: string },
): JudgmentRun {
  const run = schema.parse(value);
  if (
    run.tenantId !== scope.tenantId ||
    run.businessId !== scope.businessId ||
    run.context.tenantId !== scope.tenantId ||
    run.context.businessId !== scope.businessId ||
    run.context.evidence.some(
      (e) => e.tenantId !== scope.tenantId || e.businessId !== scope.businessId,
    )
  )
    throw new Error("Stored reasoning evidence has an invalid scope.");
  return run;
}
