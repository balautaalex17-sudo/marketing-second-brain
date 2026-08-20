import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

import type { CitationSourceOnlyRow, CitationSourceRow } from "./citations";
import { MemoryDomainError, type ContextContradiction } from "./types";

export type MemorySupabaseClient = SupabaseClient<Database>;

function databaseFailure(): never {
  throw new MemoryDomainError("The memory record could not be loaded.", "DATABASE");
}

export function normalizeContradictions(
  rows: readonly {
    claim_id: string;
    related_claim_id: string;
    relationship: ContextContradiction["relationship"];
  }[],
  rankedClaimIds: readonly string[],
): readonly ContextContradiction[] {
  const ranked = new Set(rankedClaimIds);
  const normalized = new Map<string, ContextContradiction>();
  for (const row of rows) {
    const claimId = ranked.has(row.claim_id) ? row.claim_id : row.related_claim_id;
    const relatedClaimId = claimId === row.claim_id ? row.related_claim_id : row.claim_id;
    normalized.set(`${claimId}:${relatedClaimId}`, {
      claimId,
      relatedClaimId,
      relationship: row.relationship,
    });
  }
  return [...normalized.values()].sort((left, right) =>
    `${left.claimId}:${left.relatedClaimId}`.localeCompare(
      `${right.claimId}:${right.relatedClaimId}`,
    ),
  );
}

export function createMemoryRepository(client: MemorySupabaseClient) {
  return {
    async listRecords(tenantId: string, includeGlobalKnowledge: boolean, fullTextQuery: string) {
      let query = client
        .from("memory_records")
        .select(
          "entity_table, entity_id, tenant_id, business_id, scope, memory_state, memory_type, review_status, evidence_quality, confidence, title, body, source_refs, applicability, review_due_at, expires_at, archived_at, authoritative_created_at, authoritative_updated_at",
        )
        .eq("tenant_id", tenantId);

      if (includeGlobalKnowledge) {
        query = client
          .from("memory_records")
          .select(
            "entity_table, entity_id, tenant_id, business_id, scope, memory_state, memory_type, review_status, evidence_quality, confidence, title, body, source_refs, applicability, review_due_at, expires_at, archived_at, authoritative_created_at, authoritative_updated_at",
          )
          .or(`tenant_id.eq.${tenantId},scope.eq.GLOBAL`);
      }
      if (fullTextQuery.trim()) {
        query = query.textSearch("search_document", fullTextQuery, {
          config: "simple",
          type: "websearch",
        });
      }
      const { data, error } = await query;
      if (error) databaseFailure();
      return data ?? [];
    },

    async listCitationVersions(
      sourceVersionIds: readonly string[],
    ): Promise<readonly CitationSourceRow[]> {
      if (sourceVersionIds.length === 0) return [];
      const { data, error } = await client
        .from("source_versions")
        .select(
          "id, source_id, version_label, retrieved_at, source:sources(title, canonical_url, attribution, rights_status)",
        )
        .in("id", [...new Set(sourceVersionIds)]);
      if (error) databaseFailure();
      return (data ?? []) as unknown as readonly CitationSourceRow[];
    },

    async listCitationSources(
      sourceIds: readonly string[],
    ): Promise<readonly CitationSourceOnlyRow[]> {
      if (sourceIds.length === 0) return [];
      const { data, error } = await client
        .from("sources")
        .select("id, title, canonical_url, attribution, rights_status")
        .in("id", [...new Set(sourceIds)]);
      if (error) databaseFailure();
      return (data ?? []) as readonly CitationSourceOnlyRow[];
    },

    async listContradictions(
      claimIds: readonly string[],
    ): Promise<readonly ContextContradiction[]> {
      if (claimIds.length === 0) return [];
      const rankedClaimIds = [...new Set(claimIds)];
      const [outbound, inbound] = await Promise.all([
        client
          .from("claim_relationships")
          .select("claim_id, related_claim_id, relationship")
          .in("claim_id", rankedClaimIds)
          .eq("relationship", "CONTRADICTS"),
        client
          .from("claim_relationships")
          .select("claim_id, related_claim_id, relationship")
          .in("related_claim_id", rankedClaimIds)
          .eq("relationship", "CONTRADICTS"),
      ]);
      if (outbound.error || inbound.error) databaseFailure();
      return normalizeContradictions(
        [...(outbound.data ?? []), ...(inbound.data ?? [])],
        rankedClaimIds,
      );
    },
  };
}

export type MemoryRepository = ReturnType<typeof createMemoryRepository>;
