# Private Product Brain v0.1.1 Candidate Freeze

Status: **production-ready for private memory persistence and decision-context use; consequential actions remain disabled**

```yaml
contract_id: PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE
contract_version: 0.1.1-candidate.4
previous_candidate: 0.1.1-candidate.3
contract_sha256: 218d05efe00aeaf5942b494cabf2f050f832ea1b1522666342ecb3be600ba8c7
test_sha256: a133af1434cd04ecd45d0766074b0cfd660458cc8d0c1cc157cfe208cc0d00e5
manifest_hash: 890057716a6d220ade82021fff667f5ca23fc12d7152f3f5b73a261552e0cf11
professional_audit_baseline: 6848778cecc5365dd9d17b019e9c05d82f902f0f
historical_v0_1_snapshot: 1044c09def34346e34348f760597df47ba8d97c1ff94ff5a92b50b4e2850d755
implementation_commit: e8aa82ceaba08d06186404b20d18f85084cc393d
authority_policy: POSTGRESQL_AND_AUTHENTICATED_SERVER_STATE
scope_policy:
  private_product_memory: BUSINESS
  professional_memory: GLOBAL
context_priority:
  - hard_directives
  - critical_verified_facts
  - blocking_conflicts
  - blocking_or_high_unknowns
  - nonblocking_conflicts
  - query_relevant_facts
  - relevant_unknowns
  - soft_directives
  - hypotheses
  - decisions
  - professional
  - optional
token_policy:
  normal_minimum: 1000
  normal_default: 1800
  normal_maximum: 2500
  full_serialized_envelope_bounded: true
  mandatory_overflow: FAIL_CLOSED
  omission_audit: BOUNDED_COUNTS_REASONS_AND_HASH
database:
  migrations:
    - 20260825103714_product_brain_persistence_and_rls.sql
    - 20260825152000_product_brain_adversarial_hardening.sql
    - 20260825173000_product_brain_hosted_pgcrypto_compatibility.sql
    - 20260825174500_product_brain_live_verification_fixes.sql
    - 20260825180000_product_brain_memory_submission_compatibility.sql
    - 20260825181500_product_brain_foreign_key_indexes.sql
  hosted_postgres: 17
  rls_tables: 28/28
  live_pgTAP:
    tenancy: 21/21
    memory_foundation: 57/57
    professional_rights: 10/10
    product_brain: 93/93
    total: 181/181
    status: PASS
  advisors:
    security_errors: 0
    reviewed_security_definer_warnings: 25
    unindexed_foreign_keys: 0
    empty_database_unused_index_notices: INFORMATIONAL_ONLY_ZERO_TRAFFIC
  generated_types: lib/supabase/database.types.ts
website:
  default_pages: 15
  maximum_pages: 25
  raw_body_retained: false
  changed_source_policy: RETIRE_CANDIDATES_AND_EXPIRE_LINKED_FACTS_FOR_REVIEW
verification:
  professional_hardening: 103/103
  product_deterministic: 61/61
  product_runtime: 14/14
  repository_tests: 376/376
  production_build_routes: 16
  production_build: PASS
terra_final_verdict: SHIP
production_actions_enabled: false
autonomous_marketing_execution_enabled: false
ready_for_measurement_phase: YES
```

The pure composer accepts records only after they cross the server trust
boundary. The runtime builder derives actor identity, business membership,
private records, Professional release and rights, routing, decisions, and
conflicts from canonical PostgreSQL storage. Caller-supplied authority fields
are rejected.

Website text remains untrusted staging data. Confirmation derives reviewer
identity from the authenticated session, and fact creation remains a separate,
claim-specific canonical evidence operation. Changed pages do not overwrite
facts: pending candidates are retired and linked facts expire for review.

Hosted verification found and fixed PostgreSQL extension resolution,
over-restrictive full-text matching, authorization ordering, editor review
submission compatibility, and missing foreign-key indexes. All database tests
run inside rollback transactions; the validation project remains empty.

The final live-bridge review also found that PostgreSQL returned a strict
`professional.route_filter` field that the server packet parser had not yet
declared. Candidate.4 adds one shared database-response contract, validates both
legal fail-closed route states, and regression-tests the exact RPC packet shape.

This candidate is ready for private Product Brain persistence and typed decision
context. Measurement work may begin as a separate controlled phase. Professional
corpus import, human review, rights/legal approval, and release-owner approval
remain operational prerequisites for any GLOBAL Professional records. Their
absence fails closed and does not enable consequential actions.
