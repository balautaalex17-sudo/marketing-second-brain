import { z } from "zod";
import { creativeAssetSchema, qualityChecks } from "@/lib/creative/contracts";
import { channelSetupSchema } from "@/lib/channels/contracts";
import { marketingPlanSchema } from "@/lib/delivery/contracts";

export const workTypes = [
  "operational_verification",
  "research_study",
  "experiment",
  "campaign",
  "creative_production",
  "landing_page_change",
  "lifecycle_email",
  "paid_media",
  "monitoring",
  "measurement_reconciliation",
] as const;
export const states = [
  "proposed",
  "draft",
  "awaiting_review",
  "changes_requested",
  "approved",
  "blocked",
  "ready",
  "scheduled",
  "running",
  "awaiting_outcomes",
  "ready_for_result_review",
  "completed",
  "inconclusive",
  "stopped",
  "failed",
  "cancelled",
] as const;
export const reviewTypes = [
  "study",
  "creative",
  "landing_page",
  "campaign_plan",
  "execution",
  "budget",
  "result",
  "learning",
] as const;
export const conclusions = [
  "supported",
  "not_supported",
  "operationally_completed",
  "mixed",
  "inconclusive",
  "insufficient_data",
  "invalid_experiment",
  "stopped_before_interpretation",
] as const;
const text = z.string().trim().max(4000);
const required = text.min(1);
const amount = z.number().int().nonnegative().max(100_000_000).nullable();
const timestamp = z.iso.datetime();
export const assetSchema = z.strictObject({
  id: required,
  name: required,
  hook: text,
  angle: text,
  claim: text,
  offer: text,
  format: z.enum(["image", "video", "copy", "landing_page", "email"]),
  cta: text,
  audience: text,
  channel: text,
  concept: text,
  copy: text,
  assetUrl: text,
  destinationVersion: text,
  rights: z.enum(["unknown", "review_required", "reviewed"]),
  creative: creativeAssetSchema.optional(),
});
export const planSchema = z.strictObject({
  marketing: marketingPlanSchema.optional(),
  channelSetup: channelSetupSchema.optional(),
  mediaLane: z.enum(["organic", "paid"]).optional(),
  title: required,
  objective: required,
  hypothesis: text,
  rationale: text,
  evidence: z
    .array(
      z.strictObject({
        id: required,
        title: required,
        detail: required,
        source: required,
        recordedAt: text,
      }),
    )
    .max(50),
  counterevidence: text,
  unknowns: text,
  informationValue: text,
  primaryMetric: required,
  secondaryMetrics: text,
  guardrails: required,
  prerequisites: required,
  prerequisitesResolved: z.boolean(),
  stopConditions: required,
  evidenceState: z.enum(["current", "stale", "conflicting", "unknown"]),
  measurementHealth: z.enum(["fit_for_completion_check", "review_required", "unknown"]),
  channel: required,
  audience: text,
  destination: text,
  account: text,
  positioning: text,
  offer: text,
  tracking: text,
  owner: required,
  dueDate: text,
  scheduleStart: text,
  scheduleEnd: text,
  timezone: required,
  campaignId: z.uuid().nullable(),
  decisionId: text,
  sourceLearningId: text,
  methodology: z.enum(["operational_check", "qualitative", "exploratory", "controlled"]),
  baseline: text,
  assignment: text,
  sampleRequirements: text,
  measurementWindow: text,
  contaminationRisks: text,
  delayedOutcomes: text,
  scope: z.strictObject({
    dataset: required,
    period: required,
    currency: z.string().regex(/^[A-Z]{3}$/),
    units: required,
    status: z.enum(["synthetic", "operator_reported"]),
    attribution: required,
    limitations: required,
  }),
  budget: z.strictObject({
    lifetimeMinor: amount,
    dailyMinor: amount,
    allocatedMinor: amount,
    authorityCapMinor: amount,
    providerCapMinor: amount,
    productionCostMinor: amount,
  }),
  assets: z.array(assetSchema).max(12),
});
export const resultInputSchema = z.strictObject({
  deliveredVersion: z.number().int().positive(),
  actualAt: timestamp,
  actualChannel: required,
  actualAccount: text,
  deviations: required,
  failures: text,
  interruptions: text,
  primaryOutcome: required,
  secondaryOutcomes: text,
  baseline: text,
  period: required,
  sample: required,
  delayedOutcomes: required,
  attributionLimitations: required,
  dataQuality: z.enum(["completion_only", "limited", "invalid", "reviewed_controlled"]),
  evidence: required,
  actualSpendMinor: amount,
  productionCostMinor: amount,
  conclusion: z.enum(conclusions),
  interpretation: required,
  nextAction: z.enum([
    "continue",
    "stop",
    "revise",
    "replicate",
    "expand",
    "reduce_exposure",
    "gather_more_evidence",
    "propose_another_experiment",
    "no_further_action",
  ]),
});
export const learningInputSchema = z.strictObject({
  statement: required,
  evidence: required,
  counterevidence: required,
  conditions: required,
  applicabilityLimits: required,
  replication: z.enum(["not_replicated", "replication_needed"]),
});
export const commandSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("create"), workType: z.enum(workTypes), plan: planSchema }),
  z.strictObject({ type: z.literal("edit"), plan: planSchema }),
  z.strictObject({ type: z.literal("request_review"), reviewType: z.enum(reviewTypes) }),
  z.strictObject({
    type: z.literal("review"),
    reviewType: z.enum(reviewTypes),
    decision: z.enum(["approved", "changes_requested", "rejected"]),
    notes: required,
    conditions: text,
    creativeChecks: z.array(z.enum(qualityChecks)).optional(),
  }),
  z.strictObject({ type: z.literal("schedule") }),
  z.strictObject({ type: z.literal("start") }),
  z.strictObject({
    type: z.literal("provider_update"),
    outcome: z.enum(["acknowledged", "confirmed", "unknown"]),
    note: required,
  }),
  z.strictObject({ type: z.literal("finish") }),
  z.strictObject({ type: z.literal("fail"), reason: required }),
  z.strictObject({ type: z.literal("stop"), reason: required }),
  z.strictObject({ type: z.literal("cancel"), reason: required }),
  z.strictObject({ type: z.literal("result"), result: resultInputSchema }),
  z.strictObject({ type: z.literal("learning"), learning: learningInputSchema }),
]);
export type Plan = z.infer<typeof planSchema>;
export type WorkType = (typeof workTypes)[number];
export type State = (typeof states)[number];
export type ReviewType = (typeof reviewTypes)[number];
export type Command = z.infer<typeof commandSchema>;
export type Actor = {
  id: string;
  role: "owner" | "admin" | "editor" | "viewer";
  tenantId: string;
  businessId: string;
  mode: "demo" | "authenticated";
};
export type Version = {
  number: number;
  id: string;
  author: string;
  createdAt: string;
  changedFields: string[];
  plan: Plan;
};
export type Review = {
  id: string;
  version: number;
  targetId: string;
  type: ReviewType;
  requestedBy: string;
  requestedAt: string;
  decision: "pending" | "approved" | "changes_requested" | "rejected";
  reviewer: string | null;
  reviewedAt: string | null;
  notes: string;
  conditions: string;
};
export type Attempt = {
  id: string;
  version: number;
  requestedAt: string;
  confirmedAt: string | null;
  confirmation:
    | "pending_dispatch"
    | "provider_acknowledged"
    | "confirmed_executed"
    | "unknown"
    | "operator_reported";
  stop:
    "not_requested" | "pending_dispatch" | "provider_acknowledged" | "confirmed_paused" | "unknown";
  account: string;
  channel: string;
  reservationMinor: number;
  simulation: boolean;
  note: string;
};
export type Result = z.infer<typeof resultInputSchema> & {
  id: string;
  version: number;
  recordedAt: string;
  recordedBy: string;
  attemptId: string;
  confirmation: Attempt["confirmation"];
  source: "synthetic" | "operator_reported";
};
export type Learning = z.infer<typeof learningInputSchema> & {
  id: string;
  resultId: string;
  recordId: string;
  version: number;
  businessId: string;
  audience: string;
  channel: string;
  evidenceIds: string[];
  decisionId: string;
  date: string;
  evidenceState: "observation_candidate";
  promotionState: "candidate" | "reviewed_local_candidate" | "changes_requested" | "rejected";
  reviewer: string | null;
};
export type AuditEvent = {
  id: string;
  recordId: string;
  version: number;
  at: string;
  actor: string;
  action: Command["type"];
  from: State | null;
  to: State;
  detail: string;
  reviewId: string | null;
  attemptId: string | null;
  resultId: string | null;
  learningId: string | null;
  evidenceIds: string[];
  outcome: "recorded" | "unknown";
};
export type ExecutionRecord = {
  schemaVersion: 1;
  id: string;
  tenantId: string;
  businessId: string;
  mode: "demo" | "authenticated";
  workType: WorkType;
  revision: number;
  state: State;
  versions: Version[];
  reviews: Review[];
  attempts: Attempt[];
  results: Result[];
  learnings: Learning[];
  events: AuditEvent[];
  createdAt: string;
  updatedAt: string;
};
export const currentVersion = (record: ExecutionRecord) =>
  record.versions[record.versions.length - 1]!;
export const label = (value: string) =>
  value.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
