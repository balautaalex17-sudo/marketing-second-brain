import { z } from "zod";
import type { IntelligenceModel } from "@/lib/operator/intelligence";
import type { Actor, ExecutionRecord } from "@/lib/execution/contracts";
import { researchCommandSchema, researchRecordSchema } from "@/lib/research/contracts";
import { deliveryStateSchema } from "@/lib/delivery/contracts";

const text = z.string().trim().max(4000);
const required = text.min(1);
const id = z.string().min(1).max(250);
const ids = z.array(id).max(50);
export const sections = ["goal", "customer", "offer", "growth", "guardrails"] as const;
export type Section = (typeof sections)[number];
export const sectionNames: Record<Section, string> = {
  goal: "Goal",
  customer: "Target customer",
  offer: "Offer & positioning",
  growth: "Growth approach",
  guardrails: "Guardrails",
};
export const fields: Record<Section, string[]> = {
  goal: [
    "Outcome",
    "Explanation",
    "Metric definition",
    "Baseline",
    "Target",
    "Time frame",
    "Measurement source",
    "Measurement window",
    "Measurement status",
  ],
  customer: ["Audience", "Core problem", "Boundaries"],
  offer: ["Offer", "Primary promise", "Differentiation", "Message being tested"],
  growth: ["Approach", "Primary channels", "Secondary channels", "Not prioritised"],
  guardrails: ["Budget", "Capacity", "Hard limits", "Preferences", "Exclusions"],
};
const choiceSchema = z.strictObject({
  id: z.enum(sections),
  version: z.number().int().nonnegative(),
  values: z.record(z.string(), text),
  rationale: text,
  alternatives: text,
  evidenceIds: ids,
  approvedAt: z.string().nullable(),
  approvedBy: z.string().nullable(),
});
export type Choice = z.infer<typeof choiceSchema>;
const draftSchema = choiceSchema.extend({ draftId: id, basedOn: z.number().int().nonnegative() });
const causeSchema = z.strictObject({
  id,
  title: required,
  observation: text,
  rationale: text,
  evidenceIds: ids,
  checks: text,
  opposingIds: ids.optional(),
  alternatives: text.optional(),
});
export type Cause = z.infer<typeof causeSchema>;
export const stageSchema = z.strictObject({
  id,
  title: required,
  metric: text,
  value: text,
  definition: text,
  window: text,
  measuredAt: text,
  assessment: z.enum(["Not measured", "Provisional", "Supported", "Disputed"]),
  observation: text,
  evidenceIds: ids,
  causes: z.array(causeSchema).max(20),
  checks: text,
});
export type Stage = z.infer<typeof stageSchema>;
export const decisionStates = [
  "Ready to decide",
  "Needs evidence",
  "Deferred",
  "Approved",
  "Rejected",
] as const;
export const proposalInputSchema = z.strictObject({
  title: required,
  outcome: required,
  why: text,
  measurement: text,
  stageId: text,
  evidenceIds: ids,
  evidenceAssessment: text,
  impact: text,
  effort: text,
  cost: text,
  timeToLearn: text,
  tradeoffs: text,
  alternatives: text,
  dependencies: ids,
  prerequisites: text,
});
export type ProposalInput = z.infer<typeof proposalInputSchema>;
export const prioritySchema = proposalInputSchema.extend({
  id,
  sourceKey: text,
  rank: z.number().int().positive().nullable(),
  orderReason: text,
  state: z.enum(decisionStates),
  reason: text,
  reconsider: text,
  reviewRequired: z.boolean(),
  strategyVersion: z.number().int().nonnegative(),
  evidenceVersions: z.record(z.string(), text),
  prerequisitesResolved: z.boolean(),
  investigationId: text,
  commitment: z
    .strictObject({
      horizon: z.enum(["Now", "Next", "Later"]),
      owner: text,
      condition: text,
      executionId: text,
      implementation: z.enum(["Not started", "In progress", "Blocked", "Completed"]),
      outcomeReview: z.enum(["Not due", "Pending", "Reviewed"]),
      outcome: text,
      checkpoint: text,
      checkpointDate: text,
      checkpointDecision: text,
    })
    .nullable(),
});
export type Priority = z.infer<typeof prioritySchema>;
const eventSchema = z.strictObject({
  id,
  at: required,
  actor: required,
  action: required,
  target: text,
  detail: required,
  strategyVersion: z.number().int().nonnegative(),
  evidenceIds: ids,
});
export const strategySchema = z.strictObject({
  delivery: deliveryStateSchema.optional(),
  schemaVersion: z.literal(1),
  tenantId: id,
  businessId: id,
  revision: z.number().int().nonnegative(),
  cycles: z
    .array(
      z.strictObject({
        id,
        title: required,
        capacity: z.number().int().positive().max(1000).nullable(),
        nextReview: text,
        strategyVersion: z.number().int().nonnegative(),
        choices: z.array(choiceSchema).max(5),
        drafts: z.array(draftSchema).max(5),
        stages: z.array(stageSchema).max(30),
        mainStageId: text,
        priorities: z.array(prioritySchema).max(500),
        investigations: z.record(z.string(), text),
        events: z.array(eventSchema),
        reviewedAt: z.record(z.string(), text),
        research: z.array(researchRecordSchema).max(2000).optional(),
      }),
    )
    .max(50),
});
export type Strategy = z.infer<typeof strategySchema>;
export type Cycle = Strategy["cycles"][number];
export const strategyCommandSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("research"), command: researchCommandSchema }),
  z.strictObject({
    type: z.literal("cycle"),
    title: required,
    capacity: z.number().int().positive().max(1000).nullable(),
    nextReview: text,
  }),
  z.strictObject({
    type: z.literal("settings"),
    title: required,
    capacity: z.number().int().positive().max(1000).nullable(),
    nextReview: text,
  }),
  z.strictObject({
    type: z.literal("draft"),
    section: z.enum(sections),
    values: z.record(z.string(), text),
    rationale: required,
    alternatives: text,
    evidenceIds: ids,
  }),
  z.strictObject({ type: z.literal("apply"), section: z.enum(sections), draftId: id }),
  z.strictObject({ type: z.literal("discard"), section: z.enum(sections) }),
  z.strictObject({ type: z.literal("stage"), stage: stageSchema, main: z.boolean() }),
  z.strictObject({ type: z.literal("propose"), proposal: proposalInputSchema, sourceKey: text }),
  z.strictObject({ type: z.literal("import"), runId: id }),
  z.strictObject({
    type: z.literal("decide"),
    id,
    decision: z.enum(decisionStates),
    reason: required,
    reconsider: text,
  }),
  z.strictObject({ type: z.literal("investigate"), target: id, question: required }),
  z.strictObject({ type: z.literal("prepare"), id }),
  z.strictObject({
    type: z.literal("move"),
    id,
    horizon: z.enum(["Now", "Next", "Later"]),
    reason: required,
    condition: text,
  }),
  z.strictObject({
    type: z.literal("details"),
    id,
    owner: text,
    checkpoint: text,
    checkpointDate: text,
    checkpointDecision: text,
  }),
  z.strictObject({ type: z.literal("resolve"), id, reason: required }),
  z.strictObject({ type: z.literal("complete"), id, reason: required }),
  z.strictObject({
    type: z.literal("review_outcome"),
    id,
    finding: required,
    evidenceIds: ids,
    reviewLinked: z.boolean().optional(),
  }),
  z.strictObject({ type: z.literal("review") }),
]);
export type StrategyCommand = z.infer<typeof strategyCommandSchema>;
export type StrategyActor = Pick<Actor, "id" | "role" | "tenantId" | "businessId">;
export type Reference = {
  id: string;
  title: string;
  href: string;
  kind: string;
  version: string;
  detail: string;
};
export type StrategyView = {
  state: Strategy;
  context: IntelligenceModel;
  references: Reference[];
  execution: ExecutionRecord[];
  actor: StrategyActor;
  readOnly: boolean;
  unavailable?: string;
  sample: boolean;
  availableRuns: { id: string; title: string }[];
};
export type SaveResult = { state?: Strategy; execution?: ExecutionRecord[]; error?: string };
export type SaveStrategy = (
  cycleId: string,
  revision: number,
  command: StrategyCommand,
) => Promise<SaveResult>;
