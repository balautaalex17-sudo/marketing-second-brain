# Private Product Brain v0.1.1 Candidate Freeze

Status: **contract candidate, not production-ready**

```yaml
contract_id: PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE
contract_version: 0.1.1-candidate.1
contract_sha256: d9edf879cedb53666061943923a0e3373592cf9f2f0125c6a052205e85b34abd
test_sha256: 1c9df52f26b98647c31ab003a8676078d3f30ecb6003cdef5ccb59f56c535e02
manifest_hash: d9d550aac657accd647660cf2f6d5f124a557f1b203cc01faa9adaeab27cb67f
professional_audit_baseline: 6848778cecc5365dd9d17b019e9c05d82f902f0f
historical_v0_1_snapshot: 1044c09def34346e34348f760597df47ba8d97c1ff94ff5a92b50b4e2850d755
authority_policy: POSTGRESQL_AND_AUTHENTICATED_SERVER_STATE
scope_policy:
  private_product_memory: BUSINESS
  professional_memory: GLOBAL
context_priority:
  - directives
  - critical_verified_facts
  - blocking_conflicts
  - blocking_or_high_unknowns
  - query_relevant_facts
  - hypotheses
  - decisions
  - professional
  - optional
token_policy:
  normal_minimum: 1000
  normal_default: 1800
  normal_maximum: 2500
  mandatory_overflow: FAIL_CLOSED
consequential_actions_enabled: false
```

The pure composer accepts records that have already crossed the server trust
boundary. It is not an authentication or authorization API. Runtime requests
must use a server-bound builder whose identity resolver, business entitlement,
private records, and global Professional release and rights come from canonical
storage.

Manual corrections append `USER_CORRECTION` evidence. Rejected, resolved, and
archived unknowns do not enter runtime context. The historical v0.1 candidate
is unchanged, and PB4 remains simulation-only.
