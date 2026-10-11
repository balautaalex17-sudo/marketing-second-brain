import { z } from "zod";
import {
  defaultProtocol,
  emptyWorkspace,
  investigationSchema,
  newBranch,
  newInvestigation,
  now,
  paragraphs,
  uid,
  validatePlan,
  workspaceSchema,
  type Investigation,
  type SourceReference,
  type StudioWorkspace,
} from "./model";

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
const string = (value: unknown, fallback = "") => (typeof value === "string" ? value : fallback);
const lines = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : typeof value === "string"
      ? value.split(/\n/).filter(Boolean)
      : [];
function source(raw: unknown): SourceReference {
  const s = record(raw);
  return {
    id: string(s.id, uid()),
    title: string(s.title, string(s.name, string(s.url, "Imported source"))),
    kind: s.url ? "URL" : "Document",
    stage: "Assigned",
    url: string(s.url),
    type: string(s.type, "Imported reference"),
    publishedAt: string(s.publishedAt),
    retrievedAt: "",
    freshness: "Not checked",
    access: "Permission required",
    excerpt: string(s.excerpt, string(s.content).slice(0, 1000)),
    size: typeof s.size === "number" ? Math.max(0, s.size) : 0,
    content: string(s.content),
    limitations:
      "Imported metadata. Original record retained; no retrieval or evaluation is inferred.",
  };
}
export function migrateLegacyDraft(raw: unknown): Investigation {
  const d = record(raw);
  if (!Object.keys(d).length) throw Error("The legacy draft is empty or unreadable.");
  const item = newInvestigation(string(d.objective, string(d.title)));
  item.id = string(d.id, item.id);
  item.createdAt =
    typeof d.createdAt === "string" && !Number.isNaN(Date.parse(d.createdAt))
      ? new Date(d.createdAt).toISOString()
      : null;
  item.updatedAt =
    typeof d.updatedAt === "string" && !Number.isNaN(Date.parse(d.updatedAt))
      ? new Date(d.updatedAt).toISOString()
      : "";
  item.activity = [];
  item.brief.title = string(d.title, item.brief.title);
  const c = record(d.config),
    p = defaultProtocol();
  p.geography = string(c.geography, string(d.geography, p.geography));
  p.population = string(c.audience, string(d.audience));
  p.timeframe = string(c.timeframe, p.timeframe);
  p.exclusions = string(c.exclusions);
  p.depth = /deep/i.test(string(d.depth, string(c.depth)))
    ? "Deep"
    : /quick|focused/i.test(string(d.depth))
      ? "Quick"
      : "Standard";
  const textMap: Record<string, keyof typeof p> = {
    sourcePreference: "preference",
    freshness: "freshness",
    permissions: "permissions",
    alternatives: "alternatives",
    corroboration: "corroboration",
    contradictionRules: "contradictions",
    quality: "quality",
    uncertainty: "uncertainty",
    stopping: "stopping",
  };
  for (const [oldKey, key] of Object.entries(textMap))
    if (typeof c[oldKey] === "string") Object.assign(p, { [key]: c[oldKey] });
  const arrays: Record<string, keyof typeof p> = {
    channels: "channels",
    sourceTypes: "sourceTypes",
    outputs: "outputs",
    requiredDomains: "includedDomains",
    excludedDomains: "excludedDomains",
    language: "languages",
  };
  for (const [oldKey, key] of Object.entries(arrays))
    if (c[oldKey] !== undefined) Object.assign(p, { [key]: lines(c[oldKey]) });
  item.protocol = p;
  item.legacy = structuredClone(raw);
  item.plan.sources = [
    ...(Array.isArray(d.attachments) ? d.attachments : []),
    ...(Array.isArray(d.sourceSnapshots) ? d.sourceSnapshots : []),
  ].map(source);
  item.plan.sources = item.plan.sources.filter(
    (s, i, a) => a.findIndex((x) => x.id === s.id) === i,
  );
  const plan = record(d.plan);
  item.plan.branches = (Array.isArray(plan.branches) ? plan.branches : []).map((raw) => {
    const old = record(raw),
      b = newBranch(string(old.title, string(old.domain, "Imported branch")), p);
    b.id = string(old.id, b.id);
    b.question = string(old.question, string(old.objective));
    b.questions = Array.isArray(old.questions)
      ? old.questions.map((raw) => {
          const q = record(raw);
          return {
            id: string(q.id, uid()),
            text: string(q.text, string(raw)),
            notes: string(q.notes),
          };
        })
      : lines(old.subquestions).map((text) => ({ id: uid(), text, notes: "" }));
    for (const key of [
      "notes",
      "approach",
      "comparisonGroups",
      "variables",
      "analysis",
      "freshness",
      "corroboration",
      "contradictions",
      "quality",
      "alternatives",
      "uncertainty",
      "dependencyNotes",
      "expectedFindings",
      "detail",
      "completion",
    ] as const)
      if (typeof old[key] === "string") b[key] = old[key];
    for (const key of ["methods", "requiredTypes", "sourceIds", "deliverables"] as const)
      if (old[key] !== undefined) b[key] = lines(old[key]);
    b.prerequisites = lines(old.prerequisites ?? old.dependencies);
    b.discover = lines(old.proposedSources);
    b.status = b.question ? "Configured" : "Missing input";
    return b;
  });
  const branchIds = new Set(item.plan.branches.map((b) => b.id));
  for (const b of item.plan.branches) {
    const unavailable = b.prerequisites.filter((id) => !branchIds.has(id));
    b.dependencyNotes = [b.dependencyNotes, ...unavailable.map((id) => `Legacy dependency: ${id}`)]
      .filter(Boolean)
      .join("\n");
    b.prerequisites = b.prerequisites.filter((id) => branchIds.has(id));
    for (const id of b.sourceIds)
      if (!item.plan.sources.some((s) => s.id === id))
        item.plan.sources.push({
          ...source({ id, title: `Legacy reference ${id}` }),
          kind: "Previous research",
        });
  }
  const studio = record(d.studio);
  item.messages = (Array.isArray(studio.messages) ? studio.messages : [])
    .map((raw) => {
      const m = record(raw);
      return {
        id: string(m.id, uid()),
        role: m.role === "user" ? ("user" as const) : ("assistant" as const),
        text: string(m.text, string(m.content)),
        contextId: string(m.contextId),
        attachmentIds: [],
        at: now(),
      };
    })
    .filter((m) => m.text);
  if (typeof d.brief === "string") item.brief.document = paragraphs(d.brief);
  if (d.launchedId || d.status === "running" || d.status === "ready" || d.status === "paused")
    item.runs.push({
      id: string(d.launchedId, uid()),
      status: "Archived preview",
      stage: "Legacy simulation retained",
      events: [],
      limitation:
        "This record came from the HTML preview. It is not evidence of research execution.",
    });
  validatePlan(item.plan);
  return investigationSchema.parse(item);
}
export function importWorkspace(raw: unknown): StudioWorkspace {
  const current = workspaceSchema.safeParse(raw);
  if (current.success) {
    current.data.investigations.forEach((i) => validatePlan(i.plan));
    return current.data;
  }
  const legacy = record(raw),
    workspace = emptyWorkspace();
  if (
    ![1, 3].includes(Number(legacy.version)) &&
    !legacy.objective &&
    !legacy.title &&
    !legacy.config
  )
    throw Error("Unsupported research file. Your existing data has not been changed.");
  const drafts = [
    legacy.draft,
    ...(Array.isArray(legacy.investigations) ? legacy.investigations : []),
    ...(Array.isArray(legacy.drafts) ? legacy.drafts : []),
    ...(Array.isArray(legacy.runs) ? legacy.runs : []),
  ].filter((v) => v && Object.keys(record(v)).length);
  if (!drafts.length && (legacy.objective || legacy.title)) drafts.push(legacy);
  workspace.investigations = drafts
    .map(migrateLegacyDraft)
    .filter((d, i, a) => a.findIndex((x) => x.id === d.id) === i);
  workspace.activeId = workspace.investigations[0]?.id || "";
  const preferences = record(record(legacy.draft).studio);
  workspace.preferences.selectedId = string(preferences.selected);
  workspace.preferences.expanded = lines(preferences.expanded);
  // Unknown settings, original runs, pending legacy changes and context are kept in each original record.
  return workspaceSchema.parse(workspace);
}
export const importText = (raw: string) => {
  if (raw.length > 10_000_000) throw Error("Import is larger than 10 MB.");
  return importWorkspace(z.unknown().parse(JSON.parse(raw)));
};
