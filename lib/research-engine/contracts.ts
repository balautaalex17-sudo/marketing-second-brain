import { z } from "zod";
import type { DecisionContext, ModelRoute } from "@/lib/ai-judgment/contracts";

export const ENGINE_VERSION = "research-intelligence.v1";
const text = z.string().trim().min(1).max(3000);
const id = z.string().trim().min(1).max(200);
const refs = z.array(id).max(50);
const lines = z.array(text).max(20);
export const capabilities = [
  "economics",
  "market",
  "customers",
  "competitors",
  "distribution",
  "offer",
  "contrarian",
  "measurement",
] as const;
export const policySchema = z.strictObject({
  version: z.number().int().positive(),
  enabled: z.boolean(),
  consentVersion: id,
  objective: text,
  horizon: text,
  ownerId: z.uuid(),
  approvedModels: z.array(id).min(1).max(10),
  maxRunMicrousd: z.number().int().positive().max(100_000_000),
  dailyMicrousd: z.number().int().positive().max(1_000_000_000),
  maxCalls: z.number().int().min(8).max(80),
  maxTasks: z.number().int().min(2).max(20),
  concurrency: z.number().int().min(1).max(4),
  maxRefinements: z.number().int().min(0).max(2),
  deadlineSeconds: z.number().int().min(120).max(7200),
  refreshHours: z.number().int().min(1).max(720),
  publicSources: z
    .array(
      z.strictObject({
        url: z.url().refine((v) => new URL(v).protocol === "https:"),
        originKey: id,
        geography: text,
        segment: text,
        robotsAllowed: z.literal(true),
        termsAcknowledged: z.literal(true),
        checkedAt: z.iso.datetime(),
        validUntil: z.iso.datetime(),
      }),
    )
    .max(30),
});
export type ResearchPolicy = z.infer<typeof policySchema>;
export const briefSchema = z.strictObject({
  stage: z.enum([
    "idea",
    "no_users",
    "early_users",
    "growing",
    "established",
    "declining",
    "unknown",
  ]),
  stageEvidenceIds: refs,
  decision: text,
  objective: text,
  horizon: text,
  context: z
    .array(z.strictObject({ field: text, value: text.nullable(), evidenceIds: refs }))
    .min(1)
    .max(20),
  unknowns: lines,
  constraints: lines,
  changeDecisionIf: lines,
  stoppingConditions: lines,
  tasks: z
    .array(
      z.strictObject({
        id,
        capability: z.enum(capabilities),
        question: text,
        evidenceIds: refs,
        sourceUrls: z.array(z.url()).max(5),
        completionCriteria: text,
      }),
    )
    .min(2)
    .max(20),
});
export const claimSchema = z.strictObject({
  id,
  statement: text,
  kind: z.enum(["observation", "source_claim", "interpretation", "assumption", "prediction"]),
  evidenceIds: refs,
  opposingEvidenceIds: refs,
  geography: text,
  segment: text,
  limitations: lines,
});
export const investigationSchema = z.strictObject({
  summary: text,
  claims: z.array(claimSchema).max(20),
  gaps: lines,
  changedDecision: text,
});
const costSchema = z.strictObject({
  id,
  category: z.enum([
    "delivery",
    "acquisition",
    "discount",
    "refund",
    "implementation",
    "operations",
    "research",
    "model",
  ]),
  description: text,
  amount: z.number().nonnegative().max(1e12),
  evidenceIds: refs,
});
export const opportunitySchema = z.strictObject({
  id,
  title: text,
  mechanism: text,
  customer: text,
  buyingSituation: text,
  problem: text,
  intervention: text,
  advantage: text,
  profitMechanism: text,
  evidenceIds: refs,
  opposingEvidenceIds: refs,
  assumptions: lines,
  requirements: lines,
  failureConditions: lines,
  dependencies: refs,
  overlapKey: id,
  scenarios: z
    .array(
      z.strictObject({
        name: z.enum(["downside", "base", "upside"]),
        currency: z.string().regex(/^[A-Z]{3}$/),
        horizon: text,
        incrementalRevenue: z.number().min(-1e12).max(1e12),
        costs: z.array(costSchema).min(1).max(20),
        assumptions: lines,
        evidenceIds: refs,
        limitations: text,
      }),
    )
    .max(3),
  unquantifiedReason: text.nullable(),
  test: z.strictObject({
    description: text,
    metric: text,
    baseline: text,
    expectedObservation: text,
    disconfirmingObservation: text,
    design: text,
    cost: text,
    duration: text,
    stoppingRule: text,
  }),
});
export const ideasSchema = z.strictObject({ candidates: z.array(opportunitySchema).min(1).max(4) });
export const verificationSchema = z.strictObject({
  findings: z
    .array(
      z.strictObject({
        candidateId: id,
        evidenceIds: refs,
        status: z.enum(["supported", "mixed", "insufficient", "contradicted"]),
        rationale: text,
        objections: lines,
        missingEvidence: lines,
      }),
    )
    .min(1)
    .max(8),
  contradictions: lines,
});
export const ballotSchema = z.strictObject({
  judgments: z
    .array(
      z.strictObject({
        candidateId: id,
        rank: z.number().int().min(1).max(8).nullable(),
        commercialAttractiveness: text,
        evidenceStrength: text,
        testPriority: text,
        rationale: text,
        evidenceIds: refs,
        objections: lines,
      }),
    )
    .min(1)
    .max(8),
  materialUncertainty: text.nullable(),
  followupQuestion: text.nullable(),
});
export type Brief = z.infer<typeof briefSchema>;
export type Opportunity = z.infer<typeof opportunitySchema> & {
  version: number;
  authorTaskId: string;
  hash: string;
};
export type Investigation = z.infer<typeof investigationSchema>;
export type Ballot = z.infer<typeof ballotSchema> & {
  taskId: string;
  provider: string;
  model: string;
  responseId: string;
  packetHash: string;
  order: string[];
  scenario: "current" | "conservative";
  round: number;
  comparison?: "portfolio" | "pairwise";
};
export type Phase = "plan" | "investigate" | "ideate" | "verify" | "judge" | "refine" | "complete";
export type Status =
  | "active"
  | "ready"
  | "needs_evidence"
  | "budget_reached"
  | "cancelled"
  | "unavailable"
  | "external_outcome_unknown"
  | "stale_context";
export type Task = {
  id: string;
  phase: Phase;
  capability: string;
  question: string;
  status: "pending" | "running" | "complete" | "failed";
  evidenceIds: string[];
  sourceUrls: string[];
  completionCriteria: string;
  route: ModelRoute | null;
  output: unknown;
  error: string | null;
  operationId: string;
  reservedMicrousd: number;
  receipt: {
    responseId: string;
    model: string;
    provider: string;
    inputTokens: number;
    outputTokens: number;
    costMicrousd: number;
    at: string;
  } | null;
  unreconciledReceipt?: unknown;
  judgeOrder?: string[];
  scenario?: "current" | "conservative";
};
export type Ranking = {
  candidateId: string;
  version: number;
  medianRank: number | null;
  minRank: number | null;
  maxRank: number | null;
  topShare: number | null;
  familyCount: number;
  evaluations: number;
  objections: string[];
  pairwise: { against: string; preference: number | null }[];
};
export type ResearchRun = {
  version: typeof ENGINE_VERSION;
  id: string;
  tenantId: string;
  businessId: string;
  actorId: string;
  revision: number;
  createdAt: string;
  deadline: string;
  triggerKey: string;
  status: Status;
  phase: Phase;
  policy: ResearchPolicy;
  context: DecisionContext;
  brief: Brief | null;
  tasks: Task[];
  investigations: (Investigation & { taskId: string })[];
  candidates: Opportunity[];
  candidateHistory: Opportunity[];
  verification: z.infer<typeof verificationSchema> | null;
  ballots: Ballot[];
  ranking: Ranking[];
  packetHash: string | null;
  refinementRound: number;
  spentMicrousd: number;
  stopReason: string;
  gaps: string[];
  handoffs: { candidateId: string; version: number; recordId: string }[];
};
export type EngineView = {
  runs: ResearchRun[];
  available: boolean;
  reason: string;
  readOnly: boolean;
  policy: ResearchPolicy | null;
  models?: string[];
  canConfigure?: boolean;
};
