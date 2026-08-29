# Product Brain Candidate.5 State

```yaml
baseline_commit: 3ae2eea4974898634c67b736f0a3ce3754af84af
implementation_commit: 0bb0a0de5eccf684bc67fadb6f07d838623f1171
candidate_4:
  contract_id: PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE
  contract_version: 0.1.1-candidate.4
  manifest_content_hash: 890057716a6d220ade82021fff667f5ca23fc12d7152f3f5b73a261552e0cf11
  immutable_diff: CLEAN
candidate_5:
  contract_id: PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE_5
  contract_version: 0.1.1-candidate.5
  contract_sha256: 0a7889a1ca1c78b1cc161f4af3059d6c626e289d4f0fa6b1946e600a5f11689e
  test_sha256: 8a1ee92230389ed3651c04e6a7ca023f4bcb62324b32d2c2881490fa54948082
  implementation_sha256: 2d064f03353523306af649f04f495e1283464a1a64c76316ffab8fede8c7523f
  manifest_content_hash: 065074c2ee23fcf91a17d1aa7d9f3bcb0b68b8d3e922ca65108806422cd73c97
professional_release:
  version: 0.3.1-candidate.1
  content_hash: 049a86be4ce4bac9f27eab5fc9a1cbabf4479fc56de0c219502b5bd9b2716d8f
verification:
  professional_hardening: PASS_103_OF_103
  professional_synthesis: PASS_14_OF_14
  product_frozen: PASS_61_OF_61
  candidate_5_release: PASS_4_OF_4
  product_runtime: PASS_43_OF_43
  repository: PASS_405_OF_405
  production_build: PASS_16_ROUTES
  exact_hosted_migration_rollback: PASS
  hosted_shadow_pgtap: PASS_74_OF_74
  local_database: BLOCKED_DOCKER_UNAVAILABLE
  browser_smoke: BLOCKED_CANDIDATE_5_NOT_DEPLOYED_AND_PLAYWRIGHT_UNAVAILABLE
audits:
  fresh_luna_post_implementation: 2
  luna_confirmed: 4
  luna_rejected: 1
  terra_calls: 1
  terra_verdict: FIX_FIRST
  terra_high_confirmed_and_fixed: PB-C5-016
flaws:
  confirmed: 15
  rejected: 1
  unresolved_critical: 0
  unresolved_high: 0
deployment:
  hosted_schema_committed: false
  production_customer_ready: false
  consequential_actions_enabled: false
  ready_for_measurement_design: true
current_known_blockers:
  - Local Supabase reset and pgTAP parity require Docker or Podman.
  - The real USER_CONFIRMATION enum commit cycle requires an authorized staged schema deployment.
  - Authenticated Candidate.5 browser smoke requires that staged deployment and a browser runner.
  - GitHub main branch protection still needs manual repository administration.
  - Product Brain export and deletion/erasure are not verified end to end.
  - Human, rights/legal, release-owner, live-measurement, and integration gates remain open.
status: FROZEN_INTERNAL_BETA_CANDIDATE
```

Candidate.4 remains immutable historical state. Candidate.5 is an internal
beta source-control candidate with rollback-only hosted verification. It is
not deployed, live, production-approved, or authorized for consequential
marketing actions.
