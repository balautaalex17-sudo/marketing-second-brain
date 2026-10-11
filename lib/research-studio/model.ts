import { z } from "zod";
import { appendActivity, changeEvents } from "./audit";
import { blockText, briefSection, sectionKey } from "./brief";

export const STUDIO_VERSION = 1;
export const STORAGE_KEY = "second-brain-next-research-v1";
export const LEGACY_KEYS = [
  "second-brain-overview-studio-v3",
  "second-brain-research-prototype-v1",
];
const text = z.string().max(100000);
const id = z.string().min(1).max(200);
const list = z.array(z.string().max(3000)).max(100);
const documentLeafSchema = z
  .object({
    text,
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    underline: z.boolean().optional(),
  })
  .passthrough();
const mentionNodeSchema = z
  .object({
    type: z.literal("mention"),
    value: text,
    key: text.optional(),
    children: z.array(documentLeafSchema).min(1).max(10),
  })
  .passthrough();
export const documentSchema = z
  .array(
    z
      .object({
        type: z.string().max(100),
        children: z
          .array(z.union([documentLeafSchema, mentionNodeSchema]))
          .min(1)
          .max(1000),
      })
      .passthrough(),
  )
  .min(1)
  .max(5000);
export const protocolSchema = z.object({
  approach: z.enum([
    "Exploratory",
    "Comparative",
    "Explanatory",
    "Validation",
    "Systematic",
    "Qualitative",
    "Quantitative",
    "Mixed methods",
    "Hypothesis testing",
  ]),
  depth: z.enum(["Quick", "Standard", "Deep"]),
  geography: text,
  population: text,
  segments: list,
  timeframe: text,
  startDate: text,
  endDate: text,
  languages: list,
  exclusions: text,
  channels: list,
  sourceTypes: list,
  preference: text,
  freshness: text,
  includedDomains: list,
  excludedDomains: list,
  permissions: text,
  methods: list,
  alternatives: text,
  corroboration: text,
  contradictions: text,
  quality: text,
  evidenceRequirements: text,
  uncertainty: text,
  outputs: list,
  sourceLimit: z.number().int().min(1).max(500),
  timeLimit: text,
  costLimit: text,
  stopping: text,
});
export type ResearchProtocol = z.infer<typeof protocolSchema>;
export const briefSchema = z.object({
  title: text,
  objective: text,
  document: documentSchema,
  referenceIds: list,
});
export type ResearchBrief = z.infer<typeof briefSchema>;
// The first body paragraph is the planning summary of the authoritative document.
export function briefObjective(document: ResearchBrief["document"]) {
  const objective = document.findIndex((block) => sectionKey(block) === "objective");
  if (objective >= 0) {
    if (document[objective].sectionKey === "objective")
      return briefSection(document, "objective").slice(0, 100000);
    // Existing documents used one summary paragraph under a plain heading.
    for (let i = objective + 1; i < document.length && !/^h[1-3]$/.test(document[i].type); i++) {
      const text = blockText(document[i]).trim();
      if (text) return text.slice(0, 100000);
    }
    return "";
  }
  return (
    document
      .filter((block) => !/^h[1-6]$/.test(block.type))
      .map((block) => blockText(block).trim())
      .find(Boolean) || ""
  ).slice(0, 100000);
}
export const questionSchema = z.object({ id, text, notes: text });
export type ResearchQuestion = z.infer<typeof questionSchema>;
export const branchSchema = z.object({
  id,
  parentId: id.nullable(),
  title: text,
  question: text,
  questions: z.array(questionSchema).max(100),
  notes: text,
  approach: text,
  comparisonGroups: text,
  methods: list,
  variables: text,
  analysis: text,
  sourceIds: list,
  requiredTypes: list,
  discover: list,
  restrictions: text,
  freshness: text,
  corroboration: text,
  contradictions: text,
  quality: text,
  evidenceRequirements: text.default("Every material claim needs an inspectable source"),
  alternatives: text,
  uncertainty: text,
  prerequisites: list,
  dependencyNotes: text,
  expectedFindings: text,
  deliverables: list,
  detail: text,
  sourceLimit: z.number().int().min(1).max(500),
  timeLimit: text,
  completion: text,
  status: z.enum(["Configured", "Missing input", "Blocked", "Active", "Complete"]),
});
export type ResearchBranch = z.infer<typeof branchSchema>;
export type ResearchDependency = { prerequisiteId: string; branchId: string };
export const sourceSchema = z.object({
  id,
  fileKey: id.optional(),
  title: text,
  kind: z.enum(["URL", "Document", "Previous research", "Planned source"]),
  stage: z.enum(["Planned", "Assigned", "Retrieved", "Evaluated"]),
  url: text,
  type: text,
  publishedAt: text,
  retrievedAt: text,
  freshness: text,
  access: text,
  excerpt: text,
  size: z.number().nonnegative(),
  content: text,
  limitations: text,
});
export type SourceReference = z.infer<typeof sourceSchema>;
export const evidenceSchema = z.object({
  id,
  sourceId: id,
  branchId: id,
  statement: text,
  classification: z.enum(["Supported", "Contradicted", "Uncertain"]),
  evaluatedAt: text,
});
export type EvidenceRecord = z.infer<typeof evidenceSchema>;
export const planSchema = z.object({
  builtFrom: z.string().max(100).optional(),
  branches: z.array(branchSchema).max(200),
  sources: z.array(sourceSchema).max(500),
  evidence: z.array(evidenceSchema).max(1000),
});
export type ResearchPlan = z.infer<typeof planSchema>;
const snapshotSchema = z.object({ brief: briefSchema, protocol: protocolSchema, plan: planSchema });
export type PlanSnapshot = z.infer<typeof snapshotSchema>;
export const revisionSchema = z.object({
  id,
  number: z.number().int().nonnegative(),
  at: text,
  label: text,
  snapshot: snapshotSchema,
});
export type PlanRevision = z.infer<typeof revisionSchema>;
export const proposalSchema = z.object({
  id,
  baseRevision: z.number().int().nonnegative(),
  title: text,
  branchId: id,
  status: z.enum(["Pending", "Applied", "Rejected"]),
  // The review receipt outlives the bounded undo history. Older imports remain valid.
  changes: z
    .array(
      z.object({
        title: text,
        kind: z.enum(["added", "changed"]),
        fields: z.array(z.object({ label: text, before: text.nullable(), after: text })).max(100),
      }),
    )
    .max(200)
    .optional(),
  operations: z
    .array(
      z.discriminatedUnion("kind", [
        z.object({
          kind: z.literal("split"),
          branchId: id,
          segments: z.tuple([z.string().min(1).max(100), z.string().min(1).max(100)]),
        }),
        z.object({
          kind: z.literal("validation"),
          branchId: id,
          value: z.string().min(1).max(3000),
        }),
        z.object({ kind: z.literal("question"), branchId: id, value: z.string().min(1).max(3000) }),
      ]),
    )
    .min(1)
    .max(20),
});
export type ChatProposal = z.infer<typeof proposalSchema>;
export const runSchema = z.object({
  id,
  status: text,
  stage: text,
  events: z.array(z.object({ at: text, text })).max(1000),
  limitation: text,
});
export type InvestigationRun = z.infer<typeof runSchema>;
export const activityEventSchema = z.object({
  id,
  at: z.string().datetime({ offset: true }),
  kind: z.enum([
    "investigation.created",
    "investigation.renamed",
    "objective.edited",
    "brief.edited",
    "scope.changed",
    "protocol.updated",
    "source.requirement",
    "branch.created",
    "branch.updated",
    "branch.removed",
    "source.added",
    "source.updated",
    "source.removed",
    "proposal.ready",
    "proposal.applied",
    "proposal.rejected",
    "plan.saved",
    "revision.restored",
  ]),
  title: text,
  object: text,
  objectId: text,
  view: z.enum(["Brief", "Research Plan", "Sources"]),
  focus: text.default(""),
  revision: z.number().int().nonnegative(),
  fromRevision: z.number().int().nonnegative(),
  checkpointId: text.default(""),
  changes: z.array(z.object({ field: text, before: text, after: text })).max(100),
});
export type ActivityEvent = z.infer<typeof activityEventSchema>;
export const investigationSchema = snapshotSchema.extend({
  id,
  // Unknown historical dates stay unknown when an older workspace is read.
  createdAt: z.string().datetime({ offset: true }).nullable().default(null),
  savedPlanAt: z.string().datetime({ offset: true }).nullable().default(null),
  activity: z.array(activityEventSchema).max(10000).default([]),
  revision: z.number().int().nonnegative(),
  updatedAt: text,
  history: z.array(revisionSchema).max(50),
  future: z.array(revisionSchema).max(50),
  proposals: z.array(proposalSchema).max(100),
  messages: z
    .array(
      z.object({
        id,
        role: z.enum(["user", "assistant"]),
        text,
        contextId: text,
        at: text,
        attachmentIds: list.default([]),
      }),
    )
    .max(500),
  chatDraft: z
    .object({ prompt: text, context: z.enum(["selected", "plan"]), attachmentIds: list })
    .default({ prompt: "", context: "selected", attachmentIds: [] }),
  runs: z.array(runSchema).max(100),
  legacy: z.unknown().optional(),
});
export type Investigation = z.infer<typeof investigationSchema>;
export const workspaceSchema = z.object({
  schemaVersion: z.literal(1),
  demoLabel: z.string().max(100).optional(),
  overviewInitialized: z.boolean().optional(),
  version: z.number().int().nonnegative(),
  writer: text,
  investigations: z.array(investigationSchema).max(200),
  activeId: text,
  preferences: z.object({
    pinned: z.boolean(),
    selectedId: text,
    expanded: list,
    panes: z.record(z.string(), z.number()),
    scroll: z.record(z.string(), z.number()),
  }),
  presets: z
    .array(z.object({ name: z.string().min(1).max(100), protocol: protocolSchema }))
    .max(30),
  importedKeys: list,
});
export type StudioWorkspace = z.infer<typeof workspaceSchema>;
export const uid = () => crypto.randomUUID();
export const now = () => new Date().toISOString();
export const paragraphs = (value: string) =>
  value.split(/\n/).map((text) => ({ type: "p", children: [{ text }] }));
export const defaultProtocol = (): ResearchProtocol => ({
  approach: "Exploratory",
  depth: "Standard",
  geography: "Global",
  population: "",
  segments: [],
  timeframe: "Last 90 days",
  startDate: "",
  endDate: "",
  languages: ["English"],
  exclusions: "",
  channels: ["Web", "Internal documents"],
  sourceTypes: ["Primary research", "Independent reports"],
  preference: "Primary preferred",
  freshness: "Published within the research timeframe",
  includedDomains: [],
  excludedDomains: [],
  permissions: "Confirm access before collection",
  methods: ["Comparative analysis"],
  alternatives: "Consider competing explanations",
  corroboration: "Two independent sources for material claims",
  contradictions: "Record and investigate conflicting evidence",
  quality: "Author, date, methods and conflicts of interest",
  evidenceRequirements: "Link every material claim to an inspectable source",
  uncertainty: "Separate findings, assumptions and gaps",
  outputs: ["Cited research report", "Evidence matrix", "Source register", "Research gaps"],
  sourceLimit: 20,
  timeLimit: "",
  costLimit: "",
  stopping: "Questions answered or remaining gaps documented",
});
export function newInvestigation(objective = ""): Investigation {
  const at = now(),
    investigationId = uid();
  return {
    id: investigationId,
    createdAt: at,
    savedPlanAt: null,
    activity: [
      {
        id: uid(),
        at,
        kind: "investigation.created",
        title: "Investigation draft created",
        object: "Research brief",
        objectId: investigationId,
        view: "Brief",
        focus: "",
        revision: 0,
        fromRevision: 0,
        checkpointId: "",
        changes: [],
      },
    ],
    brief: {
      title: objective.slice(0, 100) || "Untitled investigation",
      objective,
      document: paragraphs(objective),
      referenceIds: [],
    },
    protocol: defaultProtocol(),
    plan: { branches: [], sources: [], evidence: [] },
    revision: 0,
    updatedAt: at,
    history: [],
    future: [],
    proposals: [],
    messages: [],
    chatDraft: { prompt: "", context: "selected", attachmentIds: [] },
    runs: [],
  };
}
export function emptyWorkspace(): StudioWorkspace {
  return {
    schemaVersion: 1,
    version: 0,
    writer: "",
    investigations: [],
    activeId: "",
    preferences: { pinned: false, selectedId: "", expanded: [], panes: {}, scroll: {} },
    presets: [],
    importedKeys: [],
  };
}
export function newBranch(
  title: string,
  protocol: ResearchProtocol,
  parentId: string | null = null,
): ResearchBranch {
  return {
    id: uid(),
    parentId,
    title,
    question: "",
    questions: [],
    notes: "",
    approach: protocol.approach,
    comparisonGroups: "",
    methods: [...protocol.methods],
    variables: "",
    analysis: "",
    sourceIds: [],
    requiredTypes: [...protocol.sourceTypes],
    discover: [],
    restrictions: "",
    freshness: protocol.freshness,
    corroboration: protocol.corroboration,
    contradictions: protocol.contradictions,
    quality: protocol.quality,
    evidenceRequirements: protocol.evidenceRequirements,
    alternatives: protocol.alternatives,
    uncertainty: protocol.uncertainty,
    prerequisites: [],
    dependencyNotes: "",
    expectedFindings: "",
    deliverables: [...protocol.outputs],
    detail: protocol.depth,
    sourceLimit: protocol.sourceLimit,
    timeLimit: protocol.timeLimit,
    completion: protocol.stopping,
    status: "Missing input",
  };
}
export function snapshot(item: Investigation): PlanSnapshot {
  return structuredClone({ brief: item.brief, protocol: item.protocol, plan: item.plan });
}
export function revise(
  item: Investigation,
  label: string,
  mutate: (next: Investigation) => void,
): Investigation {
  const next = structuredClone(item);
  next.history = [
    ...next.history,
    { id: uid(), number: item.revision, at: now(), label, snapshot: snapshot(item) },
  ].slice(-50);
  mutate(next);
  next.revision++;
  next.future = [];
  next.updatedAt = now();
  next.activity = appendActivity(
    item.activity,
    changeEvents(item, next, next.updatedAt, next.history.at(-1)!.id),
  );
  validatePlan(next.plan);
  return investigationSchema.parse(next);
}
export function hasCycle(
  branches: ResearchBranch[],
  branchId: string,
  prerequisiteId: string,
): boolean {
  const seen = new Set<string>();
  const visit = (id: string): boolean =>
    id === branchId ||
    (!seen.has(id) &&
      (seen.add(id), branches.find((b) => b.id === id)?.prerequisites.some(visit) === true));
  return visit(prerequisiteId);
}
export function validatePlan(plan: ResearchPlan) {
  const ids = new Set(plan.branches.map((b) => b.id)),
    sourceIds = new Set(plan.sources.map((s) => s.id));
  if (ids.size !== plan.branches.length || sourceIds.size !== plan.sources.length)
    throw Error("Duplicate record identity. Import was not applied.");
  for (const b of plan.branches) {
    if (b.parentId && !ids.has(b.parentId)) throw Error("A parent branch is missing.");
    const parents = new Set([b.id]);
    let parent = b.parentId;
    while (parent) {
      if (parents.has(parent)) throw Error("A branch cannot contain itself.");
      parents.add(parent);
      parent = plan.branches.find((x) => x.id === parent)?.parentId ?? null;
    }
    for (const prerequisite of b.prerequisites) {
      if (!ids.has(prerequisite)) throw Error("A prerequisite branch is missing.");
      if (hasCycle(plan.branches, b.id, prerequisite))
        throw Error("This dependency creates a cycle. Choose an independent prerequisite.");
    }
    if (b.sourceIds.some((id) => !sourceIds.has(id))) throw Error("An assigned source is missing.");
  }
  if (plan.evidence.some((e) => !sourceIds.has(e.sourceId) || !ids.has(e.branchId)))
    throw Error("Evidence references a missing source or branch.");
}
export function deleteBranch(item: Investigation, id: string) {
  const removed = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const b of item.plan.branches)
      if (b.parentId && removed.has(b.parentId) && !removed.has(b.id)) {
        removed.add(b.id);
        changed = true;
      }
  }
  if (item.plan.evidence.some((e) => removed.has(e.branchId)))
    throw Error("This branch has evidence. Preserve it by moving the evidence before deletion.");
  item.plan.branches = item.plan.branches
    .filter((b) => !removed.has(b.id))
    .map((b) => ({ ...b, prerequisites: b.prerequisites.filter((p) => !removed.has(p)) }));
}
export function generatePlan(item: Investigation): ResearchBranch[] {
  if (!item.brief.objective.trim())
    throw Error("Add a research objective before generating a plan.");
  const questions = briefSection(item.brief.document, "questions")
    .split(/\n/)
    .map((q) => q.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter(Boolean);
  return [
    [
      "Landscape & context",
      `What is already known about ${item.brief.objective}?`,
      [
        "Which primary sources describe the current situation?",
        "Which contextual changes affect the research question?",
      ],
    ],
    [
      "Audience & alternatives",
      "How do relevant populations and alternatives compare?",
      [
        "What differences exist between target segments?",
        "What alternative explanations should be tested?",
      ],
    ],
    [
      "Independent validation",
      "Which conclusions survive independent corroboration?",
      ["Where do sources disagree?", "Which claims remain unsupported?"],
    ],
  ].map(([title, question, defaults], index) => ({
    ...newBranch(title as string, item.protocol),
    question: question as string,
    questions: [...(defaults as string[]), ...(index === 0 ? questions : [])].map((text) => ({
      id: uid(),
      text,
      notes: "",
    })),
    notes:
      index === 0
        ? [
            briefSection(item.brief.document, "background"),
            briefSection(item.brief.document, "assumptions"),
          ]
            .filter(Boolean)
            .join("\n\n")
        : index === 2
          ? briefSection(item.brief.document, "hypotheses")
          : "",
    restrictions: briefSection(item.brief.document, "constraints"),
    expectedFindings: briefSection(item.brief.document, "outcomes"),
    sourceIds: item.brief.referenceIds.filter((id) =>
      item.plan.sources.some((source) => source.id === id),
    ),
    status: "Configured" as const,
    dependencyNotes:
      index === 2
        ? "Validate findings independently; do not infer agreement from source count."
        : "",
  }));
}
export function propose(
  item: Investigation,
  branchId: string,
  prompt: string,
): ChatProposal | null {
  const branch = item.plan.branches.find((b) => b.id === branchId);
  if (!branch) return null;
  const operations: ChatProposal["operations"] = [];
  if (/split/i.test(prompt) && /enterprise/i.test(prompt) && /smb/i.test(prompt))
    operations.push({ kind: "split", branchId, segments: ["Enterprise", "SMB"] });
  if (/validat|corroborat/i.test(prompt))
    operations.push({
      kind: "validation",
      branchId,
      value:
        "At least two independent primary sources per segment; record contradictions and alternative explanations.",
    });
  if (/add.*question/i.test(prompt)) {
    const value = prompt.replace(/^.*?question\s*[:\-]?\s*/i, "").trim();
    if (value) operations.push({ kind: "question", branchId, value });
  }
  return operations.length
    ? {
        id: uid(),
        baseRevision: item.revision,
        title: `Refine ${branch.title}`,
        branchId,
        status: "Pending",
        operations,
      }
    : null;
}
export function applyProposal(item: Investigation, raw: unknown): Investigation {
  const proposal = proposalSchema.parse(raw);
  if (proposal.status !== "Pending") throw Error("This proposal has already been resolved.");
  if (item.revision !== proposal.baseRevision)
    throw Error(
      "The plan changed after this proposal. Request a fresh proposal to preserve your edits.",
    );
  return revise(item, proposal.title, (next) => {
    for (const operation of proposal.operations) {
      const branch = next.plan.branches.find((b) => b.id === operation.branchId);
      if (!branch) throw Error("The proposed branch no longer exists.");
      if (operation.kind === "split")
        for (const segment of operation.segments) {
          const child = structuredClone(branch);
          child.id = uid();
          child.parentId = branch.id;
          child.title = `${branch.title}: ${segment}`;
          child.question = `${branch.question} Focus on ${segment} customers.`;
          child.questions = child.questions.map((q) => ({ ...q, id: uid() }));
          next.plan.branches.push(child);
        }
      if (operation.kind === "validation") {
        branch.corroboration = operation.value;
        next.plan.branches
          .filter((b) => b.parentId === branch.id)
          .forEach((b) => {
            b.corroboration = operation.value;
          });
      }
      if (operation.kind === "question")
        branch.questions.push({ id: uid(), text: operation.value, notes: "" });
    }
    const saved = next.proposals.find((p) => p.id === proposal.id);
    if (saved) saved.status = "Applied";
  });
}
export function coverage(item: Investigation, b: ResearchBranch) {
  const sources = item.plan.sources.filter((s) => b.sourceIds.includes(s.id));
  return {
    planned: sources.filter((s) => s.stage === "Planned").length,
    assigned: sources.filter((s) => s.stage === "Assigned").length,
    retrieved: sources.filter((s) => s.stage === "Retrieved" || s.stage === "Evaluated").length,
    evaluated: sources.filter((s) => s.stage === "Evaluated").length,
    missing: [
      ...(!b.question.trim() ? ["Research question"] : []),
      ...(!sources.length ? ["Assigned sources"] : []),
      ...(!b.corroboration.trim() ? ["Corroboration"] : []),
    ],
  };
}
export function preflight(item: Investigation) {
  const accessBlocked = item.plan.sources.filter((s) =>
    /Permission required|Restricted/i.test(s.access),
  );
  const unconfigured = item.plan.branches.filter(
    (b) => !b.corroboration.trim() || !b.contradictions.trim() || !b.quality.trim(),
  );
  return [
    {
      title: "Research objective",
      status: item.brief.objective.trim() ? "Ready" : "Blocked",
      view: "Brief",
      detail: item.brief.objective || "Define the objective.",
    },
    {
      title: "Question coverage",
      status:
        item.plan.branches.length && item.plan.branches.every((b) => b.question.trim())
          ? "Ready"
          : "Blocked",
      view: "Research Plan",
      detail: item.plan.branches.length
        ? item.plan.branches.some((b) => !b.question.trim())
          ? `A primary question is missing. Open the branch editor to define it.`
          : `${item.plan.branches.length} branches · ${item.plan.branches.reduce((n, b) => n + b.questions.length + 1, 0)} questions defined`
        : "No research branches exist. Generate an outline from the brief first.",
    },
    {
      title: "Source access",
      status: accessBlocked.length ? "Blocked" : "Warning",
      view: "Sources",
      detail: accessBlocked.length
        ? `${accessBlocked.length} references require access permission. Review their access settings in Sources.`
        : item.plan.sources.length
          ? `${item.plan.sources.length} references are recorded; retrieval and access verification have not run. Review each reference in Sources.`
          : "No references are assigned. Add a reference in Sources and record its access requirements.",
    },
    {
      title: "Validation configured",
      status: item.plan.branches.length && !unconfigured.length ? "Ready" : "Warning",
      view: "Research Plan",
      branchId: unconfigured[0]?.id || item.plan.branches[0]?.id,
      target: "st-requirement-validation",
      detail: !item.plan.branches.length
        ? "No branch validation rules exist. Create an outline first."
        : unconfigured.length
          ? `${unconfigured.length} branches lack corroboration, contradiction handling, or quality criteria. Review their Validation settings.`
          : `All ${item.plan.branches.length} branches define corroboration, contradiction handling, and quality criteria. These are configured rules.`,
    },
    {
      title: "Evidence validated",
      status: "Warning",
      view: "Sources",
      detail: `${item.plan.evidence.length} evidence assessments recorded. A complete evaluation against the configured rules has not been recorded. Review evidence in Sources.`,
    },
    {
      title: "Scope & resources",
      status: item.protocol.population.trim() ? "Ready" : "Warning",
      view: "Brief",
      target: "st-protocol-scope",
      detail: item.protocol.population.trim()
        ? `${item.protocol.population} · ${item.protocol.geography} · ${item.protocol.timeframe} · ${item.protocol.sourceLimit} source limit`
        : "Target population is not defined. Open Scope to specify who this research covers; geography and source limits alone do not define the audience.",
    },
    {
      title: "Exact-plan execution",
      status: "Blocked",
      view: "Brief",
      detail:
        "The connected application engine does not yet accept edited Studio plans. Save the plan; no execution is simulated.",
    },
  ];
}
