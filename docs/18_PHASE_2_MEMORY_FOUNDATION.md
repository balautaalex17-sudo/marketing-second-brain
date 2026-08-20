# Phase 2 Memory and Knowledge Foundation

## Status and boundary

Phase 2 adds an empty, secure storage foundation for a future second brain. It does not add marketing research, source ingestion, crawlers, embeddings, AI calls, generated campaigns, or professional marketing knowledge. The migration intentionally contains no production knowledge rows.

PostgreSQL is authoritative. `memory_records` is a derived retrieval projection and never replaces the authoritative record. All production mutation is constrained by tenant-aware RLS, role checks, review status, immutable transition history, and safe audit metadata.

## Authoritative tables

| Table | Purpose | Important boundary |
| --- | --- | --- |
| `sources` | Source identity, rights, attribution, publisher, external reference, publication/access timestamps, summary, and JSON metadata. | Metadata only. Source bodies are not ingested in Phase 2. |
| `source_versions` | Immutable version locator, hash, effective dates, retrieval time, notes, and provenance metadata. | Inherits source access. |
| `claims` | Atomic statement with confidence, applicability, conditions, exceptions, validity, review, state, and expiry. | Evidence lives in links, not copied prose. |
| `claim_evidence` | Claim-to-source and/or source-version support, contradiction, qualification, duplication, or supersession. | At least one source reference is required; trigger prevents cross-tenant, cross-business, mismatched source/version, and restricted-rights links. |
| `claim_relationships` | Explicit claim contradictions and other relationships. | Same scope only; business-scoped claims must share the same business and claims cannot relate to themselves. |
| `playbooks` / `playbook_steps` | Versioned procedural record with business types, channels, prerequisites, inputs/actions/guardrails/metrics/conditions and ordered structured steps. | Step order is unique per playbook. |
| `businesses` | Tenant-owned business boundary. | `slug` is normalized, nonblank, and unique within its tenant; rows have a tenant composite key. |
| `business_facts` | Confirmed business statement with category/key, JSON value, origin, verification method, confirmer, validity, and supersession lineage. | Separate from hypotheses; active facts use `FACT`. |
| `business_hypotheses` | Falsifiable business proposal, type, rationale, evidence references, and verification plan. | Cannot silently become a fact. |
| `decision_records` | Tenant/business decision history with question, structured JSON selected action, alternatives, rationale, evidence references, status, and nullable prompt/model version IDs. | `selected_action` is a non-null JSON object; the record is derived into retrieval projection. |
| `lessons` | Context-bound observation draft or reviewed learning record with evidence references and integer replication count. | Defaults to `OBSERVATION`; no global transfer by ordinary tenant users. |
| `memory_state_transitions` | Immutable centralized state transition history. | Inserted only through the secure RPC. |

Additional fields such as `business_id`, `review_status`, `created_by`, `updated_by`, `archived_at`, `applicability`, `evidence_quality`, and expiry/review timestamps enforce tenant scope, review, provenance, and deterministic retrieval. `memory_state_transitions.business_id` makes business-scoped history directly auditable. Archive is a soft delete; application roles have no hard-delete policy.

The migration also indexes retrieval paths and practical reverse foreign-key links used by restrict/set-null checks, including business-scoped sources, evidence sources/versions, related claims, and fact/hypothesis source and supersession links. These are schema-level safeguards only; no live query-plan performance claim has been made while local PostgreSQL is unavailable.

## Scope, permissions, and review

`knowledge_scope` has exactly three shapes:

| Scope | `tenant_id` | `business_id` |
| --- | --- | --- |
| `GLOBAL` | null | null |
| `TENANT` | required | null |
| `BUSINESS` | required | required, with matching tenant composite key |

Every Phase 2 table has RLS enabled. Approved unarchived global records are readable to authenticated users, but global drafts are hidden. Global writes and global promotion are unavailable to normal tenant users. An editor's own non-global DRAFT source, claim, or playbook can move to `IN_REVIEW` through a narrowly scoped security-definer RLS helper; it cannot be edited after submission.

- Owners and admins manage, review, approve, archive, confirm business facts, and view drafts for their tenant.
- Editors read approved tenant/business knowledge and can create or update only their own eligible drafts, then submit source, claim, and playbook drafts for review.
- Viewers read approved tenant/business knowledge only.
- Child/link tables inherit authorization through the source, claim, or playbook parent. RLS and link-validation triggers prevent cross-tenant links, same-tenant cross-business provenance leaks, and use of `UNKNOWN` or `RESTRICTED` source rights as claim support or confirmed-fact provenance.

Source rights are recorded as `UNKNOWN`, `USER_OWNED`, `PUBLIC_DOMAIN`, `AUTHORIZED_INTERNAL`, `LICENSED_COMMERCIAL`, or `RESTRICTED`. Unknown and restricted sources can be registered for governance, but the server service refuses to use them as support for a claim. Attribution, permitted use, expiry, and version metadata remain alongside the source reference.

## States and centralized transitions

The shared `memory_state` enum is `FACT`, `HYPOTHESIS`, `OBSERVATION`, `LOCAL_LESSON`, `REPLICATED_LESSON`, `INDUSTRY_CANDIDATE`, `GLOBAL_LESSON`, `REJECTED`, and `STALE`.

`transition_memory_state` is the only normal-role state-transition RPC. It uses a fixed safe search path, derives actor identity from `auth.uid()`, validates the whitelist of authoritative entity tables, updates the record, inserts immutable transition history, and writes a safe audit row in the same transaction. Direct `memory_state` updates are trigger-blocked. Transition history update/delete is trigger-blocked and normal-role grants do not permit writing it.

The legal matrix is intentionally narrow:

- `HYPOTHESIS → FACT` is only structurally valid for a claim and needs explicit confirmation.
- `OBSERVATION` or `HYPOTHESIS → LOCAL_LESSON` needs structurally valid stored source/source-version references and is legal only for `lessons`.
- `LOCAL_LESSON → REPLICATED_LESSON` is legal only for `lessons` and needs evidence, saved reviewed replication metadata, and the authoritative lesson count of at least two.
- `REPLICATED_LESSON → INDUSTRY_CANDIDATE` and `INDUSTRY_CANDIDATE → GLOBAL_LESSON` are lesson-only trusted service/governance paths. Global promotion additionally requires global scope.
- Active records can move to `REJECTED` or `STALE`; those historical rows remain retained.
- Business hypotheses are never converted into business facts. A manager creates a separate confirmed fact or uses `supersede_business_fact` to atomically archive an old fact and create a replacement.

Positive reviewed transitions to `FACT`, `LOCAL_LESSON`, `REPLICATED_LESSON`, `INDUSTRY_CANDIDATE`, or `GLOBAL_LESSON` synchronize `review_status` to `APPROVED`. Rejections synchronize it to `REJECTED`; stale state preserves the existing review outcome. Manager-created facts and decision records are inserted approved so those records can participate in retrieval without an invented secondary approval workflow. Source-less confirmed facts use `OBSERVATIONAL` quality; a permitted linked source version deterministically sets `SOURCE_SUPPORTED`.

## Provenance and review model

Each retrieval-capable row carries source references, scope, state, review status, evidence quality, confidence, applicability, timestamps, review due date, expiry, and archive state. Editors cannot directly update `evidence_quality` on draft-capable claims, playbooks, business hypotheses, or lessons through the Data API. `claim_evidence` and `claim_relationships` preserve supporting and contradictory evidence without overwriting the claim. The claim-evidence trigger uses a fixed deterministic strength order (`REPLICATED`, `EXPERIMENT_SUPPORTED`, `EXPERT_REVIEWED`, `SOURCE_SUPPORTED`, `OBSERVATIONAL`, `UNVERIFIED`) to refresh a claim's authoritative quality and its projection.

`memory_records.search_document` contains deterministic metadata text only. It includes claim conditions/exceptions; playbook structure and ordered step title/instruction/guardrails/conditions; fact verification/origin; hypothesis rationale/plan; decision question/structured `selected_action`/rationale; and lesson context/replication metadata. Step changes securely touch their parent playbook so the projection stays synchronized. For hypotheses, decisions, and lessons, valid authoritative `evidence_refs` are retained in the projection; a separate source-version reference is appended only when not already present.

The management UI is deliberately manual and plain. It supports source draft metadata/version registration and review; claim evidence and contradictions; structured playbook steps; fact supersession; hypothesis/lesson review; transition reasons and evidence references; and a stored Context Builder result. It is not an ingestion or marketing-generation interface:

- `/app/businesses` and its child routes create empty business boundaries, manage separate facts/hypotheses, show transition history, and provide a Context Builder test form.
- `/app/knowledge/sources`, `/claims`, and `/playbooks` list records, filter review/state, create drafts, submit/review/approve where the role permits, and archive through server actions.

Each list uses the explicit empty-state text: `No marketing knowledge has been loaded. Phase 2 provides the infrastructure only.`

## Security verification contract

`supabase/tests/002_memory_foundation_rls.test.sql` starts a transaction, uses a scalar `SUM` assertion to prove all production Phase 2 knowledge tables are empty, creates fictional `Fixture` rows, then rolls them back. Its 57 assertions cover source/version provenance, evidence-quality refresh and editor self-rating denial, contradictions, structured playbook order and projection refresh, fact supersession lineage and truthful fact quality, hypothesis rejection history, authoritative lesson transition requirements, direct-state/history immutability, cross-tenant and same-tenant cross-business boundaries, source-rights denials, viewer mutation denial, editor evidence attachment and draft submission, normal global-write denial, approved-global readability, and hidden global drafts.

The hosted development project has all five current migrations applied, all 18 public tables have RLS enabled, and all production tables remain empty. The Phase 1 suite passed 21/21 live assertions, and the final corrected Phase 2 suite passed 57/57. Iterative hosted execution exposed and corrected an invalid fixture column list, a shared trigger that referenced table-specific `NEW` fields outside a table-specific branch, incorrect use of `FOUND` after a dynamic `EXECUTE`, a data-modifying CTE nested inside a pgTAP assertion, and a stale projection-count expectation. Every fictional fixture ran inside the test transaction and was rolled back.

After DDL, Supabase's advisors were used as a second review layer. A hardening migration removed anonymous execution from authenticated/internal functions, removed direct API execution from trigger-only functions, cached direct `auth.uid()` policy checks, and indexed every previously unindexed foreign key. The remaining security notices apply only to deliberate authenticated RLS helpers and RPC entry points that derive or validate the signed-in user inside their fixed-search-path bodies.

## Known limitations and future work

There are no embeddings, vector extension, vector table, external search provider, LLM, crawler, source retrieval, automatic extraction, or generated marketing recommendation. Retrieval is PostgreSQL full-text only and ranks approved rows deterministically by scope/specificity, text match, applicability, state, quality, confidence, recency, and expiry. `UNVERIFIED` is excluded only when it also falls below the configured confidence threshold; approved rows at or above that threshold remain available without inventing evidence quality. Future embeddings may be added only as a retrieval layer over this authoritative provenance-preserving model, with a new reviewed migration, RLS policy, deletion/rebuild strategy, and evaluation contracts.

No production marketing knowledge should be added until rights, source handling, review workflow, and local database/RLS verification are operational.
