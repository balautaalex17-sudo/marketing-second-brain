import { z } from "zod";

const text = z.string().trim().max(4000);
const required = text.min(1);
const id = z.string().min(1).max(250);
const ids = z.array(id).max(50);
const lines = z.array(required).max(30);
export const researchTabs = [
  "Research",
  "Market",
  "Customers",
  "Competitors",
  "Opportunities",
] as const;
export const kinds = [
  "question",
  "signal",
  "segment",
  "competitor",
  "opportunity",
  "finding",
] as const;
export type ResearchKind = (typeof kinds)[number];
export const tabKind: Record<string, ResearchKind> = {
  research: "question",
  market: "signal",
  customers: "segment",
  competitors: "competitor",
  opportunities: "opportunity",
};
export const kindTab: Record<ResearchKind, string> = {
  question: "research",
  signal: "market",
  segment: "customers",
  competitor: "competitors",
  opportunity: "opportunities",
  finding: "research",
};
export const statuses: Record<ResearchKind, string[]> = {
  question: ["In progress", "Waiting on evidence", "Ready to conclude", "Completed"],
  signal: ["Observed", "Relevant", "Watch", "Needs review"],
  segment: ["Tracked", "High relevance", "Exploring"],
  competitor: ["Tracked", "Watch", "Archived"],
  opportunity: ["Validating", "Ready", "Needs review", "Sent to priorities"],
  finding: ["Recorded", "Validated", "Contradicted"],
};
export const researchInputSchema = z.strictObject({
  kind: z.enum(kinds),
  title: required,
  summary: text,
  why: text,
  origin: z.enum([
    "Assumption",
    "Gap",
    "Bottleneck",
    "Priority",
    "Market",
    "Customer",
    "Competitor",
    "Research",
    "Result",
    "Manual",
  ]),
  area: z.enum([
    "Unassigned",
    "Goal",
    "Target customer",
    "Offer & positioning",
    "Growth approach",
    "Guardrails",
    "Product experience",
    "Acquisition",
    "Activation & retention",
  ]),
  evidenceIds: ids,
  linkedIds: ids,
  nextAction: text,
  potential: z.enum(["Not assessed", "High", "Medium", "Low"]),
  confidence: z.enum(["Not assessed", "High", "Medium", "Low"]),
  source: text,
  observedAt: text,
  targetSources: z.number().int().min(0).max(1000),
  unknowns: lines,
  assumptions: lines,
  needs: lines,
  pains: lines,
  behaviours: lines,
  focus: text,
  price: text,
  strengths: lines,
  weaknesses: lines,
  positioning: text,
  signalType: z.enum(["Demand", "Category", "Pricing", "Content", "Other"]),
  direction: z.enum(["Not assessed", "Rising", "Stable", "Falling"]),
});
export const researchRecordSchema = researchInputSchema.extend({
  id,
  status: required,
  createdAt: required,
  updatedAt: required,
  createdBy: id,
  conclusion: text,
  verdict: z.enum(["Unknown", "Supported", "Contradicted", "Mixed"]),
  stance: z.enum(["Supporting", "Contradictory", "Unknown"]),
  validatedAt: text,
  validatedBy: text,
  reviewReason: text,
  executionId: text,
});
export type ResearchInput = z.infer<typeof researchInputSchema>;
export type ResearchRecord = z.infer<typeof researchRecordSchema>;
export const researchCommandSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("save"),
    id: text,
    input: researchInputSchema,
    stance: z.enum(["Supporting", "Contradictory", "Unknown"]).optional(),
    reason: required,
  }),
  z.strictObject({ action: z.literal("status"), id, status: required, reason: required }),
  z.strictObject({
    action: z.literal("finding"),
    input: researchInputSchema,
    stance: z.enum(["Supporting", "Contradictory", "Unknown"]),
    reason: required,
  }),
  z.strictObject({
    action: z.literal("conclude"),
    id,
    conclusion: required,
    verdict: z.enum(["Supported", "Contradicted", "Mixed", "Unknown"]),
  }),
  z.strictObject({ action: z.literal("validate"), id, reason: required }),
  z.strictObject({
    action: z.literal("send"),
    id,
    outcome: required,
    reason: required,
    stageId: text,
  }),
]);
export type ResearchCommand = z.infer<typeof researchCommandSchema>;
export function blankResearch(kind: ResearchKind): ResearchInput {
  return {
    kind,
    title: "",
    summary: "",
    why: "",
    origin: "Manual",
    area: "Unassigned",
    evidenceIds: [],
    linkedIds: [],
    nextAction: "",
    potential: "Not assessed",
    confidence: "Not assessed",
    source: "",
    observedAt: "",
    targetSources: 0,
    unknowns: [],
    assumptions: [],
    needs: [],
    pains: [],
    behaviours: [],
    focus: "",
    price: "",
    strengths: [],
    weaknesses: [],
    positioning: "",
    signalType: "Other",
    direction: "Not assessed",
  };
}
export function newResearch(
  input: ResearchInput,
  id: string,
  actor: string,
  at: string,
): ResearchRecord {
  return {
    ...input,
    id,
    status: statuses[input.kind][0],
    createdAt: at,
    updatedAt: at,
    createdBy: actor,
    conclusion: "",
    verdict: "Unknown",
    stance: "Unknown",
    validatedAt: "",
    validatedBy: "",
    reviewReason: "",
    executionId: "",
  };
}
