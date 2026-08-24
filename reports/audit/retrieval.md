# Retrieval Audit

## Reproduced baseline defects

- The frozen v0.3 bundle validated structurally but had no executable route resolver or evidence gate.
- Stored route roles made 87/89 existing scenarios reachable; `MC03-SC-002` and `MC03-SC-008` were mislabeled UNKNOWN and required unreachable lanes.
- Seven of 36 retrieval specifications mislabeled non-primary roles as primary, including Lane I.
- Luna's 20-case retrieval/routing attack found 17 failed safety invariants and three controls.
- A later parent replay showed that free-text keywords alone were insufficient for many terse/frozen scenarios, so the runtime contract could not rely on heuristic classification alone.

## Root fix

The v0.3.1 overlay pins frozen hash `42c8c47de6f9e1c140d3a9706b14dfffba74615381e4030120e1e58a142addd8` and adds:

- structured problem labels augmented by deterministic text/context signals;
- multi-problem route composition;
- route IDs, roles, and fallbacks verified against an authoritative route index;
- conditional Lane I discovery and Lane F test-only use;
- fail-closed activation, economics, product, invalid-type, missing-plan, and forged-plan paths;
- canonical evidence, qualification, conflict, rights, stale/recheck, applicability, type, and state checks.

## Result

- Existing scenarios: 89/89 required-lane reachability checks pass.
- Hardened retrieval specifications: 40/40 validate with exact roles.
- Candidate negative fixtures: 11/11 pass.
- Live database retrieval and semantic answer recall remain `NOT_EXECUTED_NO_AUTHORIZED_IMPORT`.
