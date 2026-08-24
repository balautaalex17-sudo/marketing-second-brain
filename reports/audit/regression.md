# Regression Results

## Hardened suite

| Group | Result |
| --- | ---: |
| Candidate validation and negative fixtures | 12/12 pass |
| Routing, evidence, security, and action control tests | 79/79 pass |
| Hidden deterministic benchmark | 12/12 pass |
| Total | 103/103 pass |

The 79 control tests include one replay that checks all 89 existing scenarios, 27 important mutations, 12 minimum pairs, and 12 action-contract cases. The suite also covers route omission/forgery, invalid types, exact route roles, canonical evidence, fake links/rechecks, hostile fields, restricted evidence, canonical-rights override, derived action scope, caller-forged approval, finite caps, and action-kind mismatch.

## Existing and neighboring gates

- Existing scenarios: 89/89 required lanes reachable in the hardened resolver replay.
- Existing retrieval specs: all 36 transformed and role-checked; four additional hardening specs added.
- Frozen v0.3 validator and negative fixtures: pass, 14/14.
- Frozen v0.2 and v0.3 files: no diff.
- Full repository gate: pass after the final Terra fix, including docs, format, lint, TypeScript, all candidate suites, 362/362 Vitest tests, and production build.
