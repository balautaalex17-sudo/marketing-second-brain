import { z } from "zod";
import { executionTitles } from "@/lib/operator/workspace-navigation";

const text = z.string().trim().max(4000);
const required = text.min(1);
const id = z.string().min(1).max(250);
const ids = z.array(id).max(100);
const date = z.iso.datetime();
export const deliveryPages = [
  "work",
  "experiments",
  "campaigns",
  "creative",
  "live",
  "review",
  "learnings",
  "decisions",
] as const;
export type DeliveryPage = (typeof deliveryPages)[number];
export const pageTitles: Record<DeliveryPage, string> = executionTitles;
export const pageDescriptions: Record<DeliveryPage, string> = {
  work: "Turn approved plans into briefs, deliverables, and launch-ready work.",
  experiments: "Define hypotheses, prepare valid tests, and manage their execution.",
  campaigns: "Prepare and manage campaigns across channels, from approved brief to delivery.",
  creative: "Produce, review, and reuse assets linked to campaigns and experiments.",
  live: "See what is running, detect delivery issues, and act safely.",
  review: "Inspect measured outcomes, check their reliability, and record what they mean.",
  learnings: "Capture what the evidence suggests, where it applies, and what remains uncertain.",
  decisions:
    "Review proposed changes from new evidence and apply only the consequences you approve.",
};
export const channels = [
  "Meta",
  "Google",
  "TikTok",
  "Organic social",
  "SEO",
  "Email",
  "Creators",
  "Referrals",
  "Landing page",
  "Product",
  "Measurement",
  "Manual",
] as const;
export const readinessKeys = [
  "Tracking configured",
  "Assignment verified",
  "Metric definitions confirmed",
  "Assets reviewed",
  "Audience and exclusions reviewed",
  "Guardrails recorded",
  "Evaluation conditions recorded",
] as const;
export const bindingSchema = z.strictObject({
  recordId: z.uuid(),
  version: z.number().int().positive(),
  assetId: id,
});
export const marketingPlanSchema = z.strictObject({
  cycleId: text,
  initiativeId: text,
  parentWorkId: text,
  deliverables: text,
  acceptance: text,
  constraints: text,
  nextAction: text,
  workStatus: z.enum(["Ready to start", "In progress", "Needs review", "Blocked", "Completed"]),
  experimentId: text,
  question: text,
  change: text,
  design: z.enum(["Operational", "Randomised", "Before / after", "Observational", "Qualitative"]),
  eligibility: text,
  exclusions: text,
  unit: text,
  metricDefinition: text,
  evaluation: text,
  variants: z
    .array(
      z.strictObject({
        id,
        name: required,
        change: text,
        allocation: z.number().min(0).max(100),
        bindings: z.array(bindingSchema).max(20),
      }),
    )
    .max(10),
  readiness: z.array(z.enum(readinessKeys)).max(7),
  bindings: z.array(bindingSchema).max(50),
  platformConfiguration: text,
  attribution: text,
  providerUrl: text,
});
export type MarketingPlan = z.infer<typeof marketingPlanSchema>;
export const blankMarketing = (): MarketingPlan => ({
  cycleId: "",
  initiativeId: "",
  parentWorkId: "",
  deliverables: "",
  acceptance: "",
  constraints: "",
  nextAction: "",
  workStatus: "Ready to start",
  experimentId: "",
  question: "",
  change: "",
  design: "Operational",
  eligibility: "",
  exclusions: "",
  unit: "",
  metricDefinition: "",
  evaluation: "",
  variants: [],
  readiness: [],
  bindings: [],
  platformConfiguration: "",
  attribution: "",
  providerUrl: "",
});
export const measurementSchema = z.strictObject({
  metric: required,
  definition: required,
  unit: z.enum(["percent", "count", "currency", "seconds"]),
  baseline: z.number().finite().nullable(),
  observed: z.number().finite().nullable(),
  denominator: required,
  population: required,
  window: required,
  source: required,
  extractedAt: date,
  baselineSample: z.number().int().nonnegative().nullable(),
  observedSample: z.number().int().nonnegative().nullable(),
  attribution: z.enum(["Provider attributed", "Deduplicated business outcomes", "Unattributed"]),
  spendMinor: z.number().int().nonnegative().nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  outcomeCount: z.number().int().nonnegative().nullable(),
  costDefinition: text,
  guardrails: required,
  limitations: required,
  secondary: text,
  uncertainty: text,
});
export type Measurement = z.infer<typeof measurementSchema>;
export const assessmentInputSchema = z.strictObject({
  reviewState: z.enum(["Unreviewed", "In review", "Waiting", "Reviewed"]),
  validity: z.enum(["Unassessed", "Usable", "Limited", "Invalid"]),
  interpretation: z.enum([
    "Unassessed",
    "Supported",
    "Not supported",
    "Inconclusive",
    "Not applicable",
  ]),
  notes: required,
  limitationsChecked: z.boolean(),
  questionChecked: z.boolean(),
  guardrailsChecked: z.boolean(),
});
export const insightInputSchema = z.strictObject({
  claim: required,
  scope: required,
  topic: required,
  supportingIds: ids,
  opposingIds: ids,
  limitations: required,
  assessment: z.enum(["Unassessed", "Supported", "Mixed", "Contradicted"]),
  lifecycle: z.enum(["Draft", "Reviewed", "Superseded"]),
  rationale: required,
  relatedIds: ids,
  supersedes: text,
});
export type InsightInput = z.infer<typeof insightInputSchema>;
export const consequenceKinds = [
  "Knowledge revision",
  "Assumption assessment",
  "Bottleneck reassessment",
  "Close initiative",
  "Research question",
  "Priority candidate",
  "Strategic revision",
] as const;
export const consequenceInputSchema = z.strictObject({
  title: required,
  kind: z.enum(consequenceKinds),
  sourceIds: ids.min(1),
  targetId: text,
  proposed: required,
  reason: required,
  uncertainty: required,
  owner: required,
});
export type ConsequenceInput = z.infer<typeof consequenceInputSchema>;
export const deliveryStateSchema = z.strictObject({
  assessments: z
    .array(
      assessmentInputSchema.extend({ id, resultId: id, recordId: z.uuid(), at: date, actor: id }),
    )
    .max(5000),
  measurements: z
    .array(
      z.strictObject({
        id,
        resultId: id,
        recordId: z.uuid(),
        value: measurementSchema,
        at: date,
        actor: id,
        corrects: text,
      }),
    )
    .max(5000),
  insights: z
    .array(
      insightInputSchema.extend({
        id,
        version: z.number().int().positive(),
        at: date,
        actor: id,
        history: z.array(z.strictObject({ at: date, actor: id, snapshot: insightInputSchema })),
      }),
    )
    .max(2000),
  incidents: z
    .array(
      z.strictObject({
        id,
        recordId: z.uuid(),
        title: required,
        owner: required,
        openedAt: date,
        state: z.enum(["Open", "Acknowledged", "Resolved"]),
        acknowledgedAt: text,
        resolvedAt: text,
        resolution: text,
      }),
    )
    .max(2000),
  healthChecks: z
    .array(
      z.strictObject({
        id,
        recordId: z.uuid(),
        at: date,
        checkedBy: id,
        checkedAt: date,
        expiresAt: date,
        status: z.enum(["Passed", "Failed"]),
        evidence: required,
      }),
    )
    .max(5000),
  proposals: z
    .array(
      consequenceInputSchema.extend({
        id,
        cycleId: id,
        version: z.number().int().positive(),
        at: date,
        actor: id,
        decision: z.enum(["Needs review", "Approved", "Deferred", "Rejected", "No change"]),
        application: z.enum(["Not applied", "Applied", "Conflict"]),
        before: text,
        targetVersion: text,
        sourceVersions: z.record(z.string(), text),
        reviewRequired: z.boolean(),
        decisionReason: text,
        reconsider: text,
        appliedAt: text,
        appliedTarget: text,
        applicationNote: text,
      }),
    )
    .max(2000),
  knowledge: z
    .array(
      z.strictObject({
        id,
        claim: required,
        scope: required,
        sourceIds: ids,
        proposalId: id,
        rationale: required,
        limitations: required,
        reviewedAt: date,
        reviewedBy: id,
        version: z.number().int().positive(),
      }),
    )
    .max(2000),
  contextAssessments: z
    .array(
      z.strictObject({
        id,
        targetId: id,
        proposalId: id,
        assessment: required,
        at: date,
        actor: id,
        evidenceIds: ids,
      }),
    )
    .max(2000),
});
export type DeliveryState = z.infer<typeof deliveryStateSchema>;
export type Insight = DeliveryState["insights"][number];
export type Consequence = DeliveryState["proposals"][number];
export const emptyDelivery = (): DeliveryState => ({
  assessments: [],
  measurements: [],
  insights: [],
  incidents: [],
  healthChecks: [],
  proposals: [],
  knowledge: [],
  contextAssessments: [],
});
export const deliveryCommandSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("assess"),
    recordId: z.uuid(),
    resultId: id,
    input: assessmentInputSchema,
  }),
  z.strictObject({
    type: z.literal("measure"),
    recordId: z.uuid(),
    resultId: id,
    input: measurementSchema,
    corrects: text,
  }),
  z.strictObject({ type: z.literal("insight"), id: text, input: insightInputSchema }),
  z.strictObject({ type: z.literal("merge"), from: id, into: id, reason: required }),
  z.strictObject({
    type: z.literal("incident"),
    recordId: z.uuid(),
    title: required,
    owner: required,
  }),
  z.strictObject({ type: z.literal("acknowledge"), id, owner: required }),
  z.strictObject({ type: z.literal("resolve_incident"), id, evidence: required }),
  z.strictObject({
    type: z.literal("health"),
    recordId: z.uuid(),
    checkedAt: date,
    expiresAt: date,
    status: z.enum(["Passed", "Failed"]),
    evidence: required,
  }),
  z.strictObject({ type: z.literal("propose"), input: consequenceInputSchema }),
  z.strictObject({ type: z.literal("modify"), id, input: consequenceInputSchema }),
  z.strictObject({
    type: z.literal("decide"),
    id,
    decision: z.enum(["Approved", "Deferred", "Rejected", "No change"]),
    reason: required,
    reconsider: text,
  }),
  z.strictObject({ type: z.literal("apply"), id }),
]);
export type DeliveryCommand = z.infer<typeof deliveryCommandSchema>;
