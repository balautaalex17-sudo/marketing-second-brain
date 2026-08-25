# Private Product Brain v0.1.1 Candidate Freeze

Status: **integrated contract candidate, not production-ready**

```yaml
contract_id: PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE
contract_version: 0.1.1-candidate.2
previous_candidate: 0.1.1-candidate.1
contract_sha256: 3b9979e12cdd4e279195ffe394451bc15982e97858e5772e177b28ffdd5f0e7c
test_sha256: 313e17ce5be83bbde8aa782f2be50b184b8f32c2fd6c6f7a2c55125cfc61203c
manifest_hash: 2f048d1f5388ba4c1fae4760ecc034f57784d856c972a52973053bd2c0e70b8b
professional_audit_baseline: 6848778cecc5365dd9d17b019e9c05d82f902f0f
historical_v0_1_snapshot: 1044c09def34346e34348f760597df47ba8d97c1ff94ff5a92b50b4e2850d755
implementation_commit: 2ba99d513672a515f1f48e857a0e6ca7566c34a8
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
  migration_sha256:
    persistence: 0e9de6a7d6a7ee65920614a89c26c36abda6d2dc17b6bb09ac786ab65852ab83
    adversarial_hardening: f18b0c82335e81ff437788ded2617a8986a86c44c0286bb794174e11f963895c
  pgTAP_assertions: 93
  live_pgTAP_status: BLOCKED_LOCAL_DOCKER_POSTGRES_UNAVAILABLE
website:
  default_pages: 15
  maximum_pages: 25
  raw_body_retained: false
  changed_source_policy: RETIRE_CANDIDATES_AND_EXPIRE_LINKED_FACTS_FOR_REVIEW
terra_final_verdict: SHIP
consequential_actions_enabled: false
ready_for_measurement_phase: NO_UNTIL_LIVE_DATABASE_GATE_PASSES
```

The pure composer accepts records only after they cross the server trust
boundary. The runtime builder derives actor identity, business membership,
private records, Professional release/rights, routing, decisions, and conflicts
from canonical storage. Caller-supplied authority fields are rejected.

Website text remains untrusted staging data. Confirmation derives reviewer
identity from the authenticated session, and fact creation remains a separate,
claim-specific canonical evidence operation. Changed pages do not overwrite
facts: pending candidates are retired and linked facts expire for review.

The source candidate passed every offline gate and a fresh Terra review found no
reproducible HIGH or CRITICAL flaw. It cannot be called production-ready until
the migrations and 93 RLS assertions pass in a real Supabase/PostgreSQL
environment.
