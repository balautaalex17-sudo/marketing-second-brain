# Product Brain Candidate.5 State

```yaml
baseline_commit: 3ae2eea4974898634c67b736f0a3ce3754af84af
candidate_4_contract:
  contract_id: PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE
  contract_version: 0.1.1-candidate.4
  contract_hash: 218d05efe00aeaf5942b494cabf2f050f832ea1b1522666342ecb3be600ba8c7
professional_hardening_baseline: 6848778cecc5365dd9d17b019e9c05d82f902f0f
existing_test_counts:
  professional_hardening: 103/103
  product_deterministic: 61/61
  product_runtime: 14/14
  repository: 376/376
  hosted_pgtap: 181/181
  production_build: PASS
pre_edit_verification:
  professional_brain_check: PASS_103_OF_103
  product_brain_deterministic: PASS_61_OF_61
  product_brain_runtime: PASS_14_OF_14
local_database_available: false
hosted_database_available: true
hosted_database_project: Marketing Second Brain
current_known_blockers:
  - Local Supabase cannot start because Docker Desktop's Linux engine is unavailable.
  - Candidate.5 database changes require hosted rollback verification unless local Docker becomes available.
status: RUNNING
```

Candidate.4 remains immutable historical state. Candidate.5 starts from the
latest clean remote `main` in a dedicated worktree and does not claim local
database parity.
