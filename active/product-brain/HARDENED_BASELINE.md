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
integration_commit: 2ba99d513672a515f1f48e857a0e6ca7566c34a8
product_contract: 0.1.1-candidate.2
product_regressions:
  deterministic_tests: 61/61
  runtime_boundary_tests: 13/13
  repository_tests: 375/375
  production_build: PASS
  postgres_rls_specification: 93_ASSERTIONS_STATIC_ONLY
open_blockers:
  - Apply both Product Brain migrations to a disposable Supabase/PostgreSQL environment and execute the 93 pgTAP assertions.
  - Regenerate database types from the successfully migrated schema.
  - Run the existing CI database job or equivalent before any executed-environment release claim.
  - Professional corpus import, human review, rights/legal approval, and release-owner approval remain open.
  - Consequential execution, spending, and publishing remain disabled.
```

The Marketing Core v0.3 data remains frozen. The accepted v0.3.1 audit overlay
adds executable routing, canonical epistemic gates, hostile-content isolation,
and fail-closed action authority without rewriting v0.3 lane data.

PostgreSQL is the only runtime Product Brain authority. The v0.1 offline
candidate remains immutable, and v0.1.1 is still a contract candidate rather
than a production-ready release.
