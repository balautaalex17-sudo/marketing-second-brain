# Release Owner Human Review

## Gate state

- Professional gate: `MC03-HR-007`
- Reviewer role: `RELEASE_OWNER`
- State: `OPEN_UNSIGNED`
- Production release authorized: **no**
- Production import authorized: **no**
- Consequential actions enabled: **no**

The release owner must approve an exact scope. Source-control integration, nonproduction import,
production knowledge import, production customer-data processing, Measurement deployment, model or
policy promotion, and consequential actions are separate decisions.

## Exact candidate set

Confirm all pins in the [review-pack index](README.md), including:

- Marketing Core v0.3 content
  `42c8c47de6f9e1c140d3a9706b14dfffba74615381e4030120e1e58a142addd8`;
- hardened overlay content
  `049a86be4ce4bac9f27eab5fc9a1cbabf4479fc56de0c219502b5bd9b2716d8f`;
- Product Brain contract
  `71071bc960663b025e64f4bd66c96d05a203fbafd0521388f69d1190600d582b`;
- Measurement M1 migration file
  `f5566ee5621de77da73cb29f3e53bd0531607bc198ee84adb0ed7f23c79412a3`;
- repository evidence base `eb834346d176525f21293aa03ca83c2e24ac0fef`.

Any content change, correction, new source permission, implementation change, or material evidence
change requires a new pin and a review of affected decisions.

## Required prior human decisions

- [ ] [Platform mechanics](platform-mechanics.md) is signed for the exact queue and hashes.
- [ ] [Marketing science](marketing-science.md) is signed for the exact queue and hashes.
- [ ] [Rights and legal](rights-legal.md) is signed for the exact use scope and candidate.
- [ ] [Product Brain privacy](product-brain-privacy.md) is signed for the exact processing scope.
- [ ] [Measurement data owner](measurement-data-owner.md) approved the first business definitions
      and per-use quality policy.
- [ ] Any additional CRO, operator, creative, and domain queues required by `MC03-HR-003` through
      `MC03-HR-005` have accountable human dispositions. They are outside the six packets requested
      here but remain production gates in the frozen queue.

## Technical and evidence criteria

- [ ] Marketing Core v0.3 and v0.3.1 validators and focused tests pass without rewriting frozen
      data.
- [ ] Generic, raw-RAG, structured-core, and contradiction-aware baselines execute on a
      pre-registered held-out set and receive accountable human scoring.
- [ ] Any authorized nonproduction import is exact, reversible, tenant-safe, rights-filtered, and
      followed by live Context Builder retrieval, citation, contradiction, expiry, and RLS tests.
- [ ] No superiority claim is made from the Professional benchmark while 15/40 deterministic query
      probes match, 25/40 mismatch, and model comparisons are `NOT_EXECUTED`.
- [ ] Corrected GitHub `offline` and `database` jobs complete at their historical migration
      boundaries.
- [ ] `main` branch protection requires current pull requests and both checks, dismisses stale
      approvals, and blocks force pushes and deletion.
- [ ] Supabase security and performance advisories have accountable production dispositions.
- [ ] Product Brain production configuration, authenticated customer flow, export, erasure,
      revocation, incident, backup, and rollback procedures pass in the intended environment.
- [ ] Measurement M1 has a production release identity, approved definitions, empty or authorized
      initial state, reversible deployment, reconciliation, and observed production checks.
- [ ] Local Docker parity is executed or an accountable owner accepts a documented equivalent
      production evidence strategy.
- [ ] Live providers, customer evidence, budget/spend governors, and consequential actions remain
      disabled unless separately reviewed and released.

## Current release blockers

At preparation time all six requested human decisions are unsigned. Model and live retrieval
evaluation are unexecuted, production import is unauthorized, branch protection and the first
corrected GitHub database run are pending, advisor findings lack production disposition, Product
Brain summary hash naming is inconsistent with the current manifest byte hash, Measurement lacks a
standalone frozen release manifest, and live provider/customer evidence is absent.

Therefore the evidence supports only `HOLD` at this time. This is a packet assessment, not a human
release decision.

## Scope-specific decision form

Select exactly one scope per signed decision. Do not use one signature to authorize multiple rows.

| Release scope                                      | Decision | Exact version/hash | Environment | Conditions and rollback |
| -------------------------------------------------- | -------- | ------------------ | ----------- | ----------------------- |
| Source-control candidate retention                 |          |                    |             |                         |
| Nonproduction knowledge import and live evaluation |          |                    |             |                         |
| Production Marketing Core import                   |          |                    |             |                         |
| Product Brain production customer processing       |          |                    |             |                         |
| Measurement M1 production deployment               |          |                    |             |                         |
| Model or policy promotion                          |          |                    |             |                         |
| Consequential marketing actions                    |          |                    |             |                         |

Allowed decision values are `HOLD`, `REJECT`, `AUTHORIZE_WITH_CONDITIONS`, or `AUTHORIZE`.

- Release owner name and role: ____________________
- Organization and conflicts of interest: ____________________
- Review date and timezone: ____________________
- All prior approval references and their hashes: ____________________
- Evaluation run IDs and score report: ____________________
- Deployment and rollback owner: ____________________
- Monitoring window, stop conditions, and kill switch: ____________________
- Final decision for the selected row: ____________________
- Expiration or mandatory re-review date: ____________________
- Signature or accountable approval reference: ____________________

**Recorded state:** `OPEN_UNSIGNED`. A blank or missing approval is `NOT_APPROVED`.
