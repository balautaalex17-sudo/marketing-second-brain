import type { BusinessBriefView } from "./business-service";
import { buildBriefRecords, type BriefRecord } from "./brief-explorer";
import type { JudgmentRun } from "@/lib/ai-judgment/contracts";
import type { Result } from "@/lib/execution/contracts";

export interface KnowledgeAgent {
  id: string;
  name: string;
  initials: string;
  description: string;
  instructions: string | null;
  runtime: boolean;
}
export interface KnowledgeRun {
  id: string;
  question: string;
  status: string;
  createdAt: string;
  evidence: {
    id: string;
    content: string;
    kind: string;
    source: string;
    cited: boolean;
    limitations: string[];
  }[];
}
export interface KnowledgeHubModel {
  brief: BusinessBriefView;
  agents: KnowledgeAgent[];
  runs: KnowledgeRun[];
  runMessage: string;
  outcomes?:
    | (Pick<
        Result,
        | "id"
        | "version"
        | "recordedAt"
        | "source"
        | "primaryOutcome"
        | "evidence"
        | "period"
        | "sample"
        | "dataQuality"
        | "attributionLimitations"
      > & { recordId: string; title: string })[]
    | null;
  lessons: { id: string; title: string; statement: string; state: string; review: string }[] | null;
  work?:
    | {
        id: string;
        title: string;
        objective: string;
        state: string;
        lane: string;
        updatedAt: string;
      }[]
    | null;
}
export function sourceCollections(model: BusinessBriefView) {
  const sources = new Map<string, { id: string; title: string; url?: string; records: string[] }>();
  for (const evidence of model.evidence) {
    // Only aggregate a source when the backend supplied an identifiable source.
    const key =
      evidence.sourceUrl ||
      (typeof evidence.technical?.locator === "string" ? evidence.technical.locator : null);
    if (!key) continue;
    const source = sources.get(key) ?? {
      id: key,
      title: evidence.source,
      url: evidence.sourceUrl,
      records: [],
    };
    if (!source.records.includes(evidence.id)) source.records.push(evidence.id);
    sources.set(key, source);
  }
  return [...sources.values()];
}
export function recordCollection(record: BriefRecord, model: BusinessBriefView): string {
  if (record.kind === "EXTRACTION_CANDIDATE") return "research";
  if (record.kind === "DIRECTIVE") return "goals";
  return model.cabinetRecords.find((item) => item.id === record.id)?.section ?? "summary";
}
export function profileRecords(model: BusinessBriefView) {
  return buildBriefRecords(model).filter((record) => record.kind !== "EXTRACTION_CANDIDATE");
}
export function knowledgeRun(run: JudgmentRun, businessId: string): KnowledgeRun | null {
  if (run.businessId !== businessId) return null;
  const cited = new Set([
    ...(run.proposal?.claims.flatMap((claim) => claim.evidenceIds) ?? []),
    ...(run.proposal?.candidates.flatMap((candidate) => candidate.evidenceIds) ?? []),
    ...(run.proposal?.businessBrief.flatMap((field) => field.evidenceIds) ?? []),
  ]);
  const evidence = run.context.evidence;
  return {
    id: run.id,
    question: run.question,
    status: run.status,
    createdAt: run.createdAt,
    evidence: [
      ...new Map(
        evidence
          .filter((item) => item.businessId === businessId && item.tenantId === run.tenantId)
          .map((item) => [item.id, item]),
      ).values(),
    ].map((item) => ({
      id: item.id,
      content: item.content,
      kind: item.kind.replaceAll("_", " "),
      source: item.locator,
      cited: cited.has(item.id),
      limitations: item.limitations,
    })),
  };
}
