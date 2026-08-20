import type { ContextKnowledgeItem, EvidenceQuality, MemoryState } from "./types";

export interface RankingInput {
  readonly tenantId: string;
  readonly businessId: string;
  readonly task: string;
  readonly query: string;
  readonly now: string;
}

const stateWeight: Record<MemoryState, number> = {
  FACT: 70,
  HYPOTHESIS: 35,
  OBSERVATION: 25,
  LOCAL_LESSON: 55,
  REPLICATED_LESSON: 65,
  INDUSTRY_CANDIDATE: 45,
  GLOBAL_LESSON: 60,
  REJECTED: -1000,
  STALE: -300,
};

const evidenceWeight: Record<EvidenceQuality, number> = {
  UNVERIFIED: 0,
  SOURCE_SUPPORTED: 8,
  EXPERT_REVIEWED: 14,
  OBSERVATIONAL: 10,
  EXPERIMENT_SUPPORTED: 18,
  REPLICATED: 24,
};

function normalizedTerms(value: string): readonly string[] {
  return value.toLowerCase().match(/[\p{L}\p{N}_-]+/gu) ?? [];
}

function textMatches(item: ContextKnowledgeItem, terms: readonly string[]): number {
  const haystack = `${item.title} ${item.body}`.toLowerCase();
  return terms.reduce((total, term) => total + (haystack.includes(term) ? 5 : 0), 0);
}

function applicabilityMatches(item: ContextKnowledgeItem, terms: readonly string[]): number {
  const serialized = JSON.stringify(item.applicability).toLowerCase();
  return terms.reduce((total, term) => total + (serialized.includes(term) ? 2 : 0), 0);
}

function recencyScore(updatedAt: string, now: string): number {
  const ageDays = Math.max(0, (Date.parse(now) - Date.parse(updatedAt)) / 86_400_000);
  return Math.max(0, 12 - Math.floor(ageDays / 30));
}

export function scoreContextItem(item: ContextKnowledgeItem, input: RankingInput): number {
  const terms = normalizedTerms(`${input.task} ${input.query}`);
  const scopeScore =
    item.businessId === input.businessId
      ? 100
      : item.tenantId === input.tenantId
        ? 55
        : item.scope === "GLOBAL"
          ? 20
          : 0;
  return (
    scopeScore +
    textMatches(item, terms) +
    applicabilityMatches(item, terms) +
    stateWeight[item.state] +
    evidenceWeight[item.evidenceQuality] +
    Math.round(item.confidence * 20) +
    recencyScore(item.updatedAt, input.now)
  );
}

/** Deterministic sort: score, then recent update, then stable authoritative ID. */
export function rankContextItems(
  items: readonly ContextKnowledgeItem[],
  input: RankingInput,
): readonly ContextKnowledgeItem[] {
  return [...items].sort((left, right) => {
    const scoreDifference = scoreContextItem(right, input) - scoreContextItem(left, input);
    if (scoreDifference !== 0) return scoreDifference;
    const recencyDifference = Date.parse(right.updatedAt) - Date.parse(left.updatedAt);
    if (recencyDifference !== 0) return recencyDifference;
    return left.id.localeCompare(right.id);
  });
}
