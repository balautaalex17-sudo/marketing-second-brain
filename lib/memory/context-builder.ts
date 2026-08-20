import "server-only";

import { requireTenantMembership } from "@/lib/auth/require-user";
import { createSupabaseServerClient } from "@/lib/supabase/server";

import { parseSourceReferences, resolveCitations } from "./citations";
import { filterEligibleContextRecords } from "./filtering";
import { createMemoryRepository } from "./repository";
import { rankContextItems } from "./ranking";
import { MemoryDomainError, type ContextKnowledgeItem, type MarketingContext } from "./types";
import { clampContextLimit, confidenceSchema, uuidSchema } from "./validation";

export interface BuildMarketingContextInput {
  readonly tenantId: string;
  readonly businessId: string;
  readonly task: string;
  readonly query: string;
  readonly limit?: number;
  readonly includeGlobalKnowledge?: boolean;
  readonly includeContradictions?: boolean;
  readonly includeStale?: boolean;
  readonly includeExpired?: boolean;
  readonly minConfidence?: number;
}

function toContextItem(record: {
  entity_table: string;
  entity_id: string;
  tenant_id: string | null;
  business_id: string | null;
  scope: ContextKnowledgeItem["scope"];
  memory_state: ContextKnowledgeItem["state"];
  memory_type: ContextKnowledgeItem["memoryType"];
  review_status: ContextKnowledgeItem["reviewStatus"];
  evidence_quality: ContextKnowledgeItem["evidenceQuality"];
  confidence: number;
  title: string;
  body: string;
  source_refs: unknown;
  applicability: ContextKnowledgeItem["applicability"];
  review_due_at: string | null;
  expires_at: string | null;
  archived_at: string | null;
  authoritative_created_at: string;
  authoritative_updated_at: string;
}): ContextKnowledgeItem {
  return {
    id: record.entity_id,
    entityTable: record.entity_table as ContextKnowledgeItem["entityTable"],
    scope: record.scope,
    state: record.memory_state,
    memoryType: record.memory_type,
    confidence: Number(record.confidence),
    evidenceQuality: record.evidence_quality,
    reviewStatus: record.review_status,
    title: record.title,
    body: record.body,
    sourceRefs: parseSourceReferences(record.source_refs),
    applicability: record.applicability,
    tenantId: record.tenant_id,
    businessId: record.business_id,
    createdAt: record.authoritative_created_at,
    updatedAt: record.authoritative_updated_at,
    reviewDueAt: record.review_due_at,
    expiresAt: record.expires_at,
  };
}

/**
 * Deterministic stored-record retrieval only. This module does not generate, research,
 * ingest, call a model, or make external requests.
 */
export async function buildMarketingContext(
  input: BuildMarketingContextInput,
): Promise<MarketingContext> {
  uuidSchema.parse(input.tenantId);
  uuidSchema.parse(input.businessId);
  confidenceSchema.optional().parse(input.minConfidence);
  if (!input.task.trim() || !input.query.trim()) {
    throw new MemoryDomainError("A task and query are required to build context.", "VALIDATION");
  }

  await requireTenantMembership(input.tenantId);
  const client = await createSupabaseServerClient();
  const { data: business, error: businessError } = await client
    .from("businesses")
    .select("id, tenant_id")
    .eq("id", input.businessId)
    .eq("tenant_id", input.tenantId)
    .maybeSingle();
  if (businessError)
    throw new MemoryDomainError("Business ownership could not be checked.", "DATABASE");
  if (!business)
    throw new MemoryDomainError("The business is not available in this workspace.", "NOT_FOUND");

  const limit = clampContextLimit(input.limit);
  const includeGlobalKnowledge = input.includeGlobalKnowledge ?? true;
  const now = new Date().toISOString();
  const repository = createMemoryRepository(client);
  const records = await repository.listRecords(
    input.tenantId,
    includeGlobalKnowledge,
    `${input.task} ${input.query}`,
  );
  const minConfidence = input.minConfidence ?? 0.5;
  const filtered = filterEligibleContextRecords(
    records.map((record) => ({ ...toContextItem(record), archivedAt: record.archived_at })),
    {
      tenantId: input.tenantId,
      businessId: input.businessId,
      includeExpired: input.includeExpired ?? false,
      includeStale: input.includeStale ?? false,
      minConfidence,
      now,
    },
  );

  const ranked = rankContextItems(filtered.eligible, {
    tenantId: input.tenantId,
    businessId: input.businessId,
    task: input.task,
    query: input.query,
    now,
  }).slice(0, limit);
  const sourceReferences = ranked.flatMap((item) => item.sourceRefs);
  const citationVersions = await repository.listCitationVersions(
    sourceReferences.flatMap((reference) =>
      reference.sourceVersionId ? [reference.sourceVersionId] : [],
    ),
  );
  const citationSources = await repository.listCitationSources(
    sourceReferences.flatMap((reference) => (reference.sourceId ? [reference.sourceId] : [])),
  );
  const contradictions = input.includeContradictions
    ? await repository.listContradictions(
        ranked.filter((item) => item.entityTable === "claims").map((item) => item.id),
      )
    : [];

  return {
    businessFacts: ranked.filter((item) => item.entityTable === "business_facts"),
    businessHypotheses: ranked.filter((item) => item.entityTable === "business_hypotheses"),
    claims: ranked.filter((item) => item.entityTable === "claims"),
    playbooks: ranked.filter((item) => item.entityTable === "playbooks"),
    lessons: ranked.filter((item) => item.entityTable === "lessons"),
    decisionHistory: ranked.filter((item) => item.entityTable === "decision_records"),
    contradictions,
    citations: resolveCitations(sourceReferences, citationVersions, citationSources),
    excludedCounts: filtered.excludedCounts,
    retrievalMetadata: {
      query: input.query,
      task: input.task,
      limit,
      includeGlobalKnowledge,
      rankedAt: now,
      rankingVersion: "phase-2-deterministic-v1",
    },
  };
}
