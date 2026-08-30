# First-launch Measurement pack

## Decision status

`DRAFT_OPEN_DECISIONS` as of 2026-08-31. The repository does not contain an approved launch
category, real test business, owner assignment, source authority, provider event mapping, currency,
timezone, attribution duration, reporting date, minimum usable sample, target, or signature.

The prioritized category list and the Nexas Work laboratory hypothesis remain evidence about
possible scope, not a selection. This pack therefore defines what each decision means and records
every business-specific value as explicitly open instead of guessing it.

## What is fixed and what is open

| Fixed contract                                                                                    | Human decision that remains open                                                           |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Behavioral events, financial entries, and derived claims are separate truth domains.              | Real business/category and tenant/business scope.                                          |
| Customer, qualification, activation, purchase, and retention meanings are versioned per business. | Exact customer unit, provider mappings, clocks, identities, exclusions, and owners.        |
| Purchase is behavioral evidence and does not prove revenue.                                       | Revenue recognition, refund horizon, included costs, currency, and reconciliation sources. |
| Attribution is a linked, descriptive, non-causal claim.                                           | Method, model, touchpoint-specific durations, identity version, and reviewer.              |
| Reporting windows use inclusive start and exclusive end, source cutoff, and late-arrival grace.   | Timezone, dates, cutoff, grace, and snapshot.                                              |
| Missing evidence blocks only affected uses.                                                       | Decision-specific minimum samples and all approval references.                             |
| Approved history is immutable; semantic changes create a superseding version.                     | Assignees, effective windows, bridge approvals, and release approval.                      |

## Pack contents

| Artifact                                                                                         | Purpose                                                                                                                   |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
| [Launch decision form](FIRST_LAUNCH_DECISION_FORM.md)                                            | Captures the exact business choice, owners, sources, mappings, windows, thresholds, and signatures.                       |
| [Definition registry](METRIC_DEFINITIONS.md)                                                     | Defines customer through contribution margin plus attribution/reporting/sample boundaries and lists every open parameter. |
| [Quality policy](QUALITY_POLICY.md)                                                              | Defines deterministic blockers, affected uses, preserved independent truth, and resolution evidence.                      |
| [Approval and change control](APPROVAL_AND_CHANGE_CONTROL.md)                                    | Defines status transitions, immutable versions, effective windows, comparison bridges, and rollback.                      |
| [Pack schema](../../../schemas/measurement/launch-pack/measurement-launch-pack.schema.json)      | Machine-readable contract for the draft and any future approved copy.                                                     |
| [Quality-case schema](../../../schemas/measurement/launch-pack/quality-policy-cases.schema.json) | Machine-readable contract for deterministic blocker cases.                                                                |
| [Open pack fixture](../../../fixtures/measurement/launch-pack/open-launch-pack.v1.json)          | Truthful unsigned fixture with every unresolved human value null, empty, or `OPEN`.                                       |
| [Quality cases](../../../fixtures/measurement/launch-pack/quality-policy-cases.v1.json)          | One deterministic example for every required blocker.                                                                     |
| [Validation tests](../../../tests/measurement-launch-pack/launch-pack.test.mjs)                  | Reject guessed choices, partial approvals, hidden parameters, mixed truth domains, and inconsistent gates.                |

## Required definition coverage

The machine pack carries explicit versioned records for customer, qualified customer, activation,
qualified activation, activation rate, purchase, purchase conversion, retention, retention rate,
revenue, refunds, included costs, contribution margin, and the attribution window. Reporting window,
minimum usable sample, event mappings, source authority, owner assignments, quality blockers, and
change control have dedicated records.

A definition can be structurally complete while its business parameters remain open. `DRAFT`
means every required parameter must also appear in `openParameters`; `APPROVED` is invalid until
those parameters are resolved, the owner is assigned, an effective window exists, and the exact
approval subject is signed.

## Truth-domain boundary

- Customer, qualification, activation, purchase, and retention are behavioral observations or
  states derived from them.
- Revenue, refunds, and included costs come only from canonical financial entries.
- Contribution margin is derived from approved financial definitions and complete coverage.
- Attribution and qualified activation are derived claims. They never replace their inputs or gain
  causal authority.

A healthy financial source may preserve eligible revenue while broken event tracking blocks funnel
or retention analysis. Complete behavioral events do not make missing costs equal zero.

## Promotion gate

The pack stays blocked until the real business is selected; all nine responsibility roles are
assigned; behavioral and financial sources are approved; all five event mappings and fourteen
definition records have resolved parameters and non-overlapping effective windows; reporting,
attribution, sample, quality, eligibility, and change-control policies are approved; and all three
human approvers sign the same exact version/hash.

Run:

```text
npm run measurement:launch-pack:test
npm run docs:check
```

Passing checks prove internal consistency only. They do not select a category, approve a definition,
prove live data quality, authorize diagnosis, or enable any action. This pack extends
[Measurement M0](../../25_MEASUREMENT_M0.md) and the
[M1 quality/snapshot contract](../M1_QUALITY_AND_SNAPSHOTS.md); it does not replace them.
