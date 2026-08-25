# Product Brain Hardened Baseline

```yaml
professional_brain_base: d71ffe5696e96758e57e79483476d9ac948f6c6a
audit_commit: 6848778cecc5365dd9d17b019e9c05d82f902f0f
audit_regressions:
  validator: PASS
  deterministic_tests: 103/103
  consequential_action_authority: NOT_CONFIGURED_FAIL_CLOSED
  verified_at: 2026-08-25
product_brain_base: 3ee32cd7cf9b298ff8497cf6e0feb0f9c7fe1e93
integration_commit: 034567d7dae29293b8d374448d8b5724969d7ae0
open_blockers:
  - Trusted server/database authority adapter is not yet implemented.
  - Product Brain remains an offline candidate until PostgreSQL integration and RLS pass.
  - Professional corpus import, human review, rights/legal approval, and release-owner approval remain open.
  - Consequential execution, spending, and publishing remain disabled.
```

The integration preserves the frozen Marketing Core v0.3 inputs and adds the
separately versioned v0.3.1 control overlay. The original Product Brain v0.1
candidate also remains immutable.
