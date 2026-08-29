# Product Brain Hardened Baseline

```yaml
professional_brain_base: d71ffe5696e96758e57e79483476d9ac948f6c6a
audit_commit: 6848778cecc5365dd9d17b019e9c05d82f902f0f
audit_integration_commit: 034567d7dae29293b8d374448d8b5724969d7ae0
audit_regressions:
  validator: PASS
  deterministic_tests: 103/103
  consequential_action_authority: NOT_CONFIGURED_FAIL_CLOSED
  hostile_retrieval_boundary: PASS
  verified_at: 2026-08-25
product_brain_base: 3ee32cd7cf9b298ff8497cf6e0feb0f9c7fe1e93
integration_commit: e8aa82ceaba08d06186404b20d18f85084cc393d
historical_product_contract: 0.1.1-candidate.4
historical_product_manifest: 890057716a6d220ade82021fff667f5ca23fc12d7152f3f5b73a261552e0cf11
candidate_5:
  contract: 0.1.1-candidate.5
  implementation_commit: 0bb0a0de5eccf684bc67fadb6f07d838623f1171
  manifest: 065074c2ee23fcf91a17d1aa7d9f3bcb0b68b8d3e922ca65108806422cd73c97
  release_state: INTERNAL_BETA_CANDIDATE
product_regressions:
  deterministic_tests: 61/61
  candidate_5_release_tests: 4/4
  runtime_boundary_tests: 43/43
  repository_tests: 405/405
  production_build: PASS_16_ROUTES
  candidate_5_hosted_shadow_pgtap: 74/74_ROLLBACK
  candidate_5_exact_migration: PASS_ROLLBACK
  cross_tenant_leakage: 0
  wrong_business_leakage: 0
  forged_authority_effect: 0
  forged_confirmation_effect: 0
  directive_injection_effect: 0
hosted_database:
  postgres_version: 17
  candidate_5_schema_committed: false
  validation_data_rows_after_tests: 0
open_blockers:
  - Local Docker database parity.
  - Authorized staged migration and real enum commit cycle.
  - Authenticated Candidate.5 browser smoke.
  - Branch protection required checks.
  - Product Brain export and deletion/erasure verification.
  - Human, rights/legal, release-owner, and live integration gates.
intentional_boundaries:
  - Consequential execution, spending, and publishing remain disabled.
  - Lane H and real Lane J remain unstarted.
  - GLOBAL Professional records remain unavailable until their own human, rights, and release gates pass.
```

The Marketing Core v0.3 data remains frozen. The accepted v0.3.1 audit overlay
adds executable routing, canonical epistemic gates, hostile-content isolation,
and fail-closed action authority without rewriting v0.3 lane data.

PostgreSQL is the only runtime Product Brain authority. Candidate.4 remains
immutable historical state. Candidate.5 is hardened for an internal beta
candidate, not production: its migration has rollback-only hosted verification
and has not been deployed. Every consequential marketing action remains
disabled.
