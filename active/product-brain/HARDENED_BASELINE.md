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
integration_commit: b6ee38918678152019beeff2380150abcc104b01
product_contract: 0.1.1-candidate.3
product_regressions:
  deterministic_tests: 61/61
  runtime_boundary_tests: 13/13
  repository_tests: 375/375
  production_build: PASS
  postgres_rls_live: 181/181
  cross_tenant_leakage: 0
  wrong_business_leakage: 0
  forged_authority_effect: 0
  forged_confirmation_effect: 0
  directive_injection_effect: 0
hosted_database:
  postgres_version: 17
  public_tables_with_rls: 28/28
  missing_foreign_key_indexes: 0
  security_advisor_errors: 0
  validation_data_rows_after_tests: 0
open_blockers: []
intentional_boundaries:
  - Consequential execution, spending, and publishing remain disabled.
  - Lane H and real Lane J remain unstarted.
  - GLOBAL Professional records remain unavailable until their own human, rights, and release gates pass.
```

The Marketing Core v0.3 data remains frozen. The accepted v0.3.1 audit overlay
adds executable routing, canonical epistemic gates, hostile-content isolation,
and fail-closed action authority without rewriting v0.3 lane data.

PostgreSQL is the only runtime Product Brain authority. The historical v0.1
offline candidate remains immutable. The v0.1.1 candidate is production-ready
for private persistence and typed decision context, while every consequential
marketing action remains disabled.
