# Context Builder

## Purpose

`buildMarketingContext(input)` in `lib/memory/context-builder.ts` is a server-only deterministic retrieval function. It validates the signed-in tenant and requested business ownership before reading through the authenticated Supabase client. It never calls an LLM, external API, embedding service, crawler, source search, or research provider.

Its input is:

```ts
{
  tenantId,
  businessId,
  task,
  query,
  limit?,
  includeGlobalKnowledge?,
  includeContradictions?,
  includeStale?,
  includeExpired?,
  minConfidence?
}
```

`limit` is clamped to 1 through 50, defaulting to 12. A tenant ID from a caller is never sufficient authorization: the server compares it to the authenticated membership and confirms the business belongs to it.

## Stored retrieval path

1. The migration projects claims, playbooks, business facts, business hypotheses, decision records, and lessons into `memory_records`.
2. The projection trigger creates a PostgreSQL `tsvector` `search_document` from deterministic authoritative metadata: structured playbooks and ordered steps, decision question/action/rationale, fact verification, lesson context, and other entity fields. Claim-evidence and playbook-step changes securely touch their parents to refresh provenance and full text.
3. The authenticated repository runs PostgreSQL full-text matching against `search_document` and is still subject to RLS.
4. A pure eligibility helper removes records excluded by archive, review, state, expiry, confidence, and business ownership rules. It rejects a `BUSINESS` row from another business even when that row is in the same tenant.
5. A pure deterministic ranker orders the remaining stored rows and resolves source and source-version citations.

No projection is authoritative. Each returned item has the authoritative entity ID and table plus scope, state, review status, confidence, evidence quality, applicability, timestamps, and source references.

## Default exclusions

The builder excludes other-tenant rows through RLS and tenant ownership checks. It then excludes wrong-business rows, archived rows, non-approved/global-draft rows, `REJECTED`, `STALE` unless requested, expired rows unless requested, and values below `minConfidence` (default 0.5). A below-threshold unverified non-hypothesis is classified as unsupported; approved unverified rows at or above the configured threshold remain retrievable without inventing evidence quality. `excludedCounts.otherBusiness` records the defensive same-tenant business exclusion.

The Context Builder does not infer missing knowledge. An empty result is a valid result for this intentionally empty Phase 2 foundation.

## Deterministic ranking

The ranker combines, in a fixed order and without randomness:

1. business specificity;
2. tenant specificity;
3. task/query title and body match;
4. applicability JSON match;
5. memory state;
6. evidence quality;
7. confidence;
8. recency; and
9. stable authoritative ID as final tie breaker.

The source code keeps ranking independent from database access for unit coverage. It does not claim that a ranking score proves a fact or a causal relationship.

## Result contract and citations

The result has exactly these top-level groups:

```text
businessFacts
businessHypotheses
claims
playbooks
lessons
decisionHistory
contradictions
citations
excludedCounts
retrievalMetadata
```

`decisionHistory` is an additive typed group for `decision_records`; every item preserves its authoritative ID, scope, state, confidence, review/provenance fields, applicability, and timestamps. `citations` resolve source IDs and source-version IDs. A citation includes the source ID, optional source-version ID and label, title, canonical URL when recorded, attribution when recorded, rights status, retrieval timestamp, and evidence relationship/quality when present. Citations are sorted and de-duplicated by version when present, otherwise by source. Contradictions are optional, normalized from either stored direction, and come only from `claim_relationships` entries marked `CONTRADICTS`.

## Limits and future evolution

Phase 2 has no semantic/vector retrieval, source body, recommendation generator, campaign action, or automatic decision. It is deliberately a provenance-preserving full-text baseline. Future semantic retrieval must remain a secondary index, preserve every RLS/review/rights filter before ranking, provide rebuild and deletion controls, and be evaluated against this deterministic baseline before adoption.
