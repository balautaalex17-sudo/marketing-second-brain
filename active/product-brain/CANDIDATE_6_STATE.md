# Product Brain Candidate.6 State

```yaml
track: TRACK_A_PRIVATE_PRODUCT_BRAIN
baseline_commit: fca95475a35730b0e64fa260819a845b950aa2f5
baseline_branch: origin/main
working_branch: fix/product-brain-candidate-6
candidate_5:
  contract_id: PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE_5
  freeze_commit: 621bb6ac7ae2c159e0dc140f1c6aa20d4afc4b8b
  implementation_commit: 0bb0a0de5eccf684bc67fadb6f07d838623f1171
  immutable: true
candidate_6:
  contract_id: PRIVATE_PRODUCT_BRAIN_V0_1_1_CANDIDATE_6
  contract_version: 0.1.1-candidate.6
  contract_hash: 71071bc960663b025e64f4bd66c96d05a203fbafd0521388f69d1190600d582b
  test_hash: fdf742983821b1b4f435be12e9950fbafd01ab0c1e5f70681d74ec47862133b3
  implementation_hash: a20dd12dbe8a279db3959468591e0c7a24dbeaa43da016915abfa6835715b486
  implementation_commit: 2a758d6c495c08564d80c8efd788a40d6ab34376
  manifest_hash: d841686a4fb4930e551f11df8a13a0adfdd17d1ca415eb453d838e4327ad2dff
  status: INTERNAL_BETA_CANDIDATE_NOT_DEPLOYED
scope:
  measurement_m0_modified: false
  professional_lane_data_modified: false
  consequential_actions_enabled: false
verification:
  focused_candidate_6: 31/31 PASS
  product_base: 61/61 PASS
  candidate_5_byte_freeze: PASS
  candidate_6_release_controls: 18/18 PASS
  candidate_6_freeze_tests: 3/3 PASS
  product_runtime: 58/58 PASS
  professional_synthesis: 14/14 PASS
  professional_hardening: 103/103 PASS
  typecheck: PASS
  lint: PASS
  formatting: PASS
  integration_check: PASS
  production_build: PASS
  repository_check: BLOCKED_191_PASS_242_FAIL_LANE_A_CHILD_PROCESS_OUTPUT
  database_reset: BLOCKED_DOCKER_UNAVAILABLE
  database_pgtap: BLOCKED_LOCAL_POSTGRES_UNAVAILABLE
agents:
  luna: COMPLETE_FINDINGS_REPRODUCED_AND_FIXED
  terra: COMPLETE_READ_ONLY_NO_HIGH_CRITICAL
  terra_verdict: SHIP_INTERNAL_BETA
deployment:
  hosted_schema_committed: false
  production_customer_ready: false
```

Candidate.6 adds one forward migration and no production fixtures. The public
legacy context function is moved into a schema with no client or service-role
usage/execute privilege; v2 remains the only supported ticket-bound runtime
entry point. Tickets store task/query hashes only and expired tickets are
deleted during registration and retrieval.

Facts now require a current owner/admin plus a matching confirmed/corrected
candidate, evidence link, unsuperseded item, completed page, successful parent
run, current URL/hash source version, and eligible business-scoped source.
Identical confirmations return one active fact and emit a distinct replay audit
event.

Website runs now use two-minute database leases, heartbeat, immutable persisted
page plans, immediate page checkpoints, and retry-after-expiry recovery when a
crashed worker still owns the lease. Retries skip `STAGED` and `UNCHANGED`
pages. Changed history is reconciled only when its replacement run succeeds,
while identical URL/hash/parser content reuses canonical history.

Professional relationship expansion independently includes eligible related
evidence and rights, keeps stored source/target direction even when the selected
endpoint is the target, and emits full relationship content once with compact
typed references elsewhere. Consequential actions remain disabled.

Candidate.6 is a forward-only Product Brain hardening pass. Candidate.5,
Measurement M0, Professional Brain lane data, and the untracked
`PHASE_3_MASTER_EXECUTION_PROMPT.md` remain outside the change boundary.

Two direct read-only Luna audits completed. Their accepted relationship,
rights, terminal replay, overlap, append-only evidence, lock ordering, archived
source, first-use source race, crash recovery, and RPC-scope findings were
reproduced and fixed by the parent. One parser-only supersession proposal was
rejected because identical content must remain unsuperseded.

The fresh read-only Terra review found no evidence-backed HIGH or CRITICAL
blocker and returned `SHIP_INTERNAL_BETA`. Database migration execution,
pgTAP, generated types, authenticated browser smoke, and the remaining release
gates are still required before staged deployment.

The repository-wide gate reaches the full test suite after documentation,
formatting, lint, TypeScript, candidate validation, Product, and Professional
checks pass. It then reproduces the baseline Lane A mutation-harness failure:
191 tests pass and 242 fail because validator child processes return empty
output. No Lane A or Measurement file is changed by Candidate.6.
