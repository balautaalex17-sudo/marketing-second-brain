import { buildBriefRecords, valueText } from "./brief-explorer";
import { sourceCollections, type KnowledgeHubModel } from "./knowledge-hub";

export const intelligencePages = ["sources", "assumptions", "knowledge", "graph", "gaps"] as const;
export type IntelligencePage = (typeof intelligencePages)[number] | "results";
export type NodeKind =
  "knowledge" | "assumption" | "evidence" | "decision" | "experiment" | "result" | "learning";
export type Confidence = "High" | "Medium" | "Low" | "Very low" | "Not assessed";
export type GapContext = {
  owner?: string;
  impact?: "Critical" | "High" | "Medium" | "Low";
  urgency?: "Now" | "This quarter" | "Later";
  why?: string;
  missingEvidence?: string[];
  recommendation?: { title: string; description: string; effort?: string; target?: string };
  investigations?: { id: string; title: string; href: string; status: string }[];
  resolution?: {
    conclusion: string;
    confidence: Confidence;
    evidenceIds: string[];
    resolvedAt: string;
  };
};
export type IntelRecord = {
  id: string;
  kind: NodeKind | "gap";
  title: string;
  description: string;
  category: string;
  confidence: Confidence;
  status: string;
  updated: string | null;
  sourceIds: string[];
  points: string[];
  notes: string;
  rationale: string;
  validation: string[];
  limitations: string[];
  known: string[];
  assumed: string[];
  missing: string;
  priority: "Critical blockers" | "Needs evidence" | "Lower priority";
  blockedIds: string[];
  completed: number[];
  history: string[];
  conflict?: boolean;
  graphLabel?: string;
  position?: [number, number];
  href?: string;
  gap?: GapContext;
  evidenceQuality?: "Strong" | "Medium" | "Weak";
};
export type IntelSource = {
  id: string;
  name: string;
  kind: "Connected" | "Files" | "Web" | "Manual";
  status: "Current" | "Aging" | "Missing" | "Disabled" | "Recorded";
  updated: string | null;
  usedFor: string[];
  icon: string;
  description: string;
  url?: string;
};
export type IntelEdge = { from: string; to: string; label: string };
export type IntelligenceModel = {
  businessName: string;
  businessId?: string;
  sources: IntelSource[];
  records: IntelRecord[];
  edges: IntelEdge[];
  agents: { id: string; name: string; initials: string; description: string }[];
  unavailable?: string;
  sample: boolean;
};

export function record(
  input: Pick<IntelRecord, "id" | "kind" | "title"> & Partial<IntelRecord>,
): IntelRecord {
  return {
    description: "",
    category: "Business",
    confidence: "Not assessed",
    status: "Recorded",
    updated: null,
    sourceIds: [],
    points: [],
    notes: "",
    rationale: "",
    validation: [],
    limitations: [],
    known: [],
    assumed: [],
    missing: "",
    priority: "Needs evidence",
    blockedIds: [],
    completed: [],
    history: [],
    ...input,
  };
}
export function intelligencePage(value: string | null | undefined): IntelligencePage {
  if (value === "evidence") return "knowledge";
  if (value === "results") return "results";
  return intelligencePages.find((page) => page === value) ?? "knowledge";
}
export function knowledgeView(section: string | null, view: string | null) {
  return section === "evidence" || view === "evidence" ? "evidence" : "claims";
}
export function supportingEvidence(id: string, model: IntelligenceModel): IntelRecord[] {
  const ids = new Set(model.edges.filter((edge) => edge.to === id).map((edge) => edge.from));
  return model.records.filter(
    (item) => ids.has(item.id) && ["evidence", "result"].includes(item.kind),
  );
}
export function evidenceClaims(id: string, model: IntelligenceModel): IntelRecord[] {
  const ids = new Set(model.edges.filter((edge) => edge.from === id).map((edge) => edge.to));
  return model.records.filter(
    (item) => ids.has(item.id) && ["knowledge", "assumption"].includes(item.kind),
  );
}
export function relatedIds(id: string | null, edges: IntelEdge[]): Set<string> {
  return new Set(
    id
      ? [
          id,
          ...edges.flatMap((edge) =>
            edge.from === id ? [edge.to] : edge.to === id ? [edge.from] : [],
          ),
        ]
      : [],
  );
}
export function weakRecord(item: IntelRecord): boolean {
  return Boolean(
    item.conflict ||
    (item.kind === "assumption" && (item.confidence === "Low" || item.sourceIds.length === 0)),
  );
}
export function recordStatus(item: IntelRecord): string {
  return item.conflict ? "Conflicting records" : item.status;
}
export function dateLabel(value: string | null): string {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? "Not recorded"
    : new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(
        date,
      );
}
export function connectedIntelligence(model: KnowledgeHubModel): IntelligenceModel {
  const base = `/app/businesses/${model.brief.business.id}`;
  const collections = sourceCollections(model.brief);
  const categoryNames: Record<string, string> = {
    summary: "Business",
    offers: "Product",
    customers: "Audience",
    market: "Market",
    economics: "Pricing",
    journey: "Retention",
    goals: "Business",
    operations: "Business",
    brand: "Business",
  };
  const sources: IntelSource[] = collections.map((source) => {
    const evidence = model.brief.evidence.find((item) => source.records.includes(item.id));
    return {
      id: source.id,
      name: source.title,
      kind: source.url ? "Web" : "Manual",
      status: "Recorded",
      updated: evidence?.recordedAt ?? null,
      usedFor: [
        ...new Set(
          source.records.flatMap((id) => {
            const saved = model.brief.cabinetRecords.find((item) => item.id === id);
            return saved ? [categoryNames[saved.section] ?? "Business"] : [];
          }),
        ),
      ],
      icon: source.url ? "globe" : "business",
      description:
        "Saved source provenance. Connection and refresh availability have not been recorded.",
      url: source.url,
    };
  });
  const records = buildBriefRecords(model.brief)
    .filter((item) => item.kind !== "DIRECTIVE")
    .map((item) => {
      const saved = model.brief.cabinetRecords.find((entry) => entry.id === item.id);
      const evidence = model.brief.evidence.find((entry) => entry.id === item.id);
      return record({
        id: item.id,
        kind: item.kind === "FACT" ? "knowledge" : item.kind === "UNKNOWN" ? "gap" : "assumption",
        title: valueText(item.value) || item.title,
        description: item.detail || item.title,
        category: categoryNames[saved?.section ?? "summary"] ?? "Business",
        status:
          item.kind === "UNKNOWN"
            ? "Open"
            : item.kind === "HYPOTHESIS" || item.kind === "EXTRACTION_CANDIDATE"
              ? "Needs validation"
              : item.state,
        updated: item.product?.reviewedAt ?? evidence?.recordedAt ?? null,
        sourceIds: collections
          .filter((source) => source.records.includes(item.id))
          .map((source) => source.id),
        rationale: item.detail ?? "",
        missing: item.nextEvidence ?? "",
        validation: item.nextEvidence ? [item.nextEvidence] : [],
        priority: item.product?.blocking ? "Critical blockers" : "Needs evidence",
        conflict: item.conflict,
        href: `${base}/memory?legacy=1&record=${encodeURIComponent(item.id)}`,
      });
    });
  const edges: IntelEdge[] = [];
  for (const evidence of model.brief.product ? model.brief.evidence : []) {
    const id = `evidence:${evidence.id}`;
    records.push(
      record({
        id,
        kind: "evidence",
        title: evidence.title,
        description: evidence.excerpt,
        status: evidence.kind,
        updated: evidence.recordedAt ?? null,
        sourceIds: collections
          .filter((source) => source.records.includes(evidence.id))
          .map((source) => source.id),
        href: `${base}/memory?legacy=1&record=${encodeURIComponent(evidence.id)}`,
      }),
    );
    if (records.some((item) => item.id === evidence.id))
      edges.push({ from: id, to: evidence.id, label: "recorded context for" });
  }
  for (const result of model.outcomes ?? []) {
    records.push(
      record({
        id: `result:${result.id}`,
        kind: "result",
        title: result.title,
        description: result.primaryOutcome,
        status: result.source === "synthetic" ? "Synthetic result" : "Operator reported",
        updated: result.recordedAt,
        category: "Results",
        notes: result.evidence,
        points: [
          `Work version: ${result.version}`,
          `Period: ${result.period}`,
          `Sample: ${result.sample}`,
          `Data quality: ${result.dataQuality.replaceAll("_", " ")}`,
        ],
        missing: result.attributionLimitations,
        limitations: result.attributionLimitations ? [result.attributionLimitations] : [],
        validation: [result.attributionLimitations],
        href: `${base}/execution?area=results&tab=outcomes&view=flow&record=${encodeURIComponent(result.recordId)}&stage=learn`,
      }),
    );
    if (model.work?.some((work) => work.id === result.recordId))
      edges.push({
        from: `work:${result.recordId}`,
        to: `result:${result.id}`,
        label: "recorded result",
      });
  }
  for (const run of model.runs) {
    const id = `run:${run.id}`;
    records.push(
      record({
        id,
        kind: "decision",
        title: run.question,
        description: "Saved reasoning run. Its status and cited evidence are preserved.",
        status: run.status,
        updated: run.createdAt,
        href: `${base}/execution?area=plan&run=${encodeURIComponent(run.id)}`,
      }),
    );
    for (const evidence of run.evidence.filter((item) => item.cited)) {
      // Only exact persisted citations become edges; proximity is never evidence.
      if (records.some((item) => item.id === evidence.id))
        edges.push({ from: evidence.id, to: id, label: "cited by" });
    }
  }
  for (const lesson of model.lessons ?? [])
    records.push(
      record({
        id: `lesson:${lesson.id}`,
        kind: "learning",
        title: lesson.title,
        description: lesson.statement,
        status: lesson.state,
        href: `${base}/memory?type=lessons&record=${encodeURIComponent(`lesson:${lesson.id}`)}`,
      }),
    );
  for (const work of model.work ?? [])
    records.push(
      record({
        id: `work:${work.id}`,
        kind: "experiment",
        title: work.title,
        description: work.objective,
        status: work.state,
        updated: work.updatedAt,
        href: `${base}/execution?area=create&record=${encodeURIComponent(work.id)}`,
      }),
    );
  return {
    businessName: model.brief.business.name,
    businessId: model.brief.business.id,
    sources,
    records,
    edges,
    agents: model.agents,
    sample: false,
    unavailable:
      model.brief.unavailableReason ||
      (!model.brief.product
        ? "Business records could not be loaded. Reload the workspace to try again."
        : model.outcomes === null
          ? "Saved results could not be loaded. Reload the workspace to try again."
          : undefined),
  };
}
