import { z } from "zod";
import { modelRouteSchema } from "@/lib/ai-judgment/contracts";
import {
  ENGINE_VERSION,
  policySchema,
  briefSchema,
  opportunitySchema,
  investigationSchema,
  verificationSchema,
  ballotSchema,
} from "./contracts";

const phase = z.enum(["plan", "investigate", "ideate", "verify", "judge", "refine", "complete"]);
const number = z.number().int().nonnegative();
const lines = z.array(z.string());
const candidate = opportunitySchema.extend({
  version: z.number().int().positive(),
  authorTaskId: z.string(),
  hash: z.string(),
});
const evidence = z.object({
  id: z.string(),
  sourceId: z.string(),
  sourceVersion: z.string(),
  dependenceKey: z.string(),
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
  content: z.string(),
  sourceDate: z.string().nullable(),
  retrievedAt: z.string(),
  validUntil: z
    .string()
    .refine((value) => Number.isFinite(Date.parse(value)))
    .nullable(),
  locator: z.string(),
  limitations: lines,
  tenantId: z.string(),
  businessId: z.string(),
});
const task = z.object({
  id: z.string(),
  phase,
  capability: z.string(),
  question: z.string(),
  status: z.enum(["pending", "running", "complete", "failed"]),
  evidenceIds: lines,
  sourceUrls: lines,
  completionCriteria: z.string(),
  route: modelRouteSchema.nullable(),
  output: z.unknown(),
  error: z.string().nullable(),
  operationId: z.string(),
  reservedMicrousd: number,
  receipt: z
    .object({
      responseId: z.string(),
      model: z.string(),
      provider: z.string(),
      inputTokens: number,
      outputTokens: number,
      costMicrousd: number,
      at: z.iso.datetime(),
    })
    .nullable(),
  unreconciledReceipt: z.unknown().optional(),
  judgeOrder: lines.optional(),
  scenario: z.enum(["current", "conservative"]).optional(),
});

/** The durable snapshot is validated on reads as well as at model boundaries. */
export const savedResearchSchema = z.object({
  version: z.literal(ENGINE_VERSION),
  id: z.uuid(),
  tenantId: z.string(),
  businessId: z.string(),
  actorId: z.string(),
  revision: number,
  createdAt: z.iso.datetime(),
  deadline: z.iso.datetime(),
  triggerKey: z.string(),
  status: z.enum([
    "active",
    "ready",
    "needs_evidence",
    "budget_reached",
    "cancelled",
    "unavailable",
    "external_outcome_unknown",
    "stale_context",
  ]),
  phase,
  policy: policySchema,
  brief: briefSchema.nullable(),
  tasks: z.array(task),
  context: z.object({
    tenantId: z.string(),
    businessId: z.string(),
    sourceKey: z.string(),
    executionKey: z.string(),
    executionRevision: z.string(),
    evidence: z.array(evidence),
    omitted: z.array(z.object({ id: z.string(), reason: z.string() })),
    conflicts: z.array(z.unknown()),
    measurementLimits: z.array(z.unknown()),
    baseline: z.object({
      status: z.string(),
      primaryBottleneck: z.string(),
      nextStep: z.string(),
      heuristicWeight: z.number().nullable(),
      hash: z.string(),
    }),
    sourceRevisions: z.object({ product: z.string(), professional: z.string() }).nullable(),
    measurementSnapshotId: z.string().nullable(),
  }),
  investigations: z.array(investigationSchema.extend({ taskId: z.string() })),
  candidates: z.array(candidate),
  candidateHistory: z.array(candidate),
  verification: verificationSchema.nullable(),
  ballots: z.array(
    ballotSchema.extend({
      taskId: z.string(),
      provider: z.string(),
      model: z.string(),
      responseId: z.string(),
      packetHash: z.string(),
      order: lines,
      scenario: z.enum(["current", "conservative"]),
      round: number,
      comparison: z.enum(["portfolio", "pairwise"]).optional(),
    }),
  ),
  ranking: z.array(
    z.object({
      candidateId: z.string(),
      version: number,
      medianRank: z.number().nullable(),
      minRank: z.number().nullable(),
      maxRank: z.number().nullable(),
      topShare: z.number().min(0).max(1).nullable(),
      familyCount: number,
      evaluations: number,
      objections: lines,
      pairwise: z.array(
        z.object({ against: z.string(), preference: z.number().min(0).max(1).nullable() }),
      ),
    }),
  ),
  handoffs: z.array(
    z.object({ candidateId: z.string(), version: z.number().int().positive(), recordId: z.uuid() }),
  ),
  gaps: lines,
  spentMicrousd: number,
  refinementRound: number,
  packetHash: z.string().nullable(),
  stopReason: z.string(),
});
