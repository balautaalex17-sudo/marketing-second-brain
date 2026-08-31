# First-launch quality and affected-use policy

## Status

Policy `1.2.0-draft.1` is deterministic and unsigned. It never turns missing evidence into zero,
never upgrades a draft to approved, and never treats one healthy source as proof that every other
source is healthy.

A quality assessment is made per business, snapshot, reporting window, definition version, and
downstream use. Each blocker stops only the uses named below. Independently eligible behavioral or
financial observations remain available under their own gates.

## Required blockers

| Rule                            | Trigger                                                                                                                                                                               | Blocked uses                                                                                                                                               | Preserved use when independently eligible                                        | Resolution                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `HUMAN_APPROVAL_MISSING`        | Exact definitions, policies, or required signatures are unsigned.                                                                                                                     | Every decision-oriented metric, comparison, diagnosis, experiment interpretation, and action.                                                              | Review-only staging diagnostics.                                                 | Assign owners and sign the same exact version/hash.                                      |
| `EVENT_MAPPING_OPEN`            | Any required customer, qualification, activation, purchase, or retention mapping lacks provider names, rule, clock, idempotency key, exclusions, owner approval, or effective window. | Qualified-customer, activation, purchase-conversion, retention, identity-funnel, attribution, cohort, experiment, diagnosis, and decision-comparison uses. | Independently reconciled revenue, net revenue, refunds, and contribution margin. | Data owner approves every exact mapping and a new quality assessment/snapshot is issued. |
| `MISSING_INCLUDED_COSTS`        | Any required cost category is missing, partial, unavailable, unmapped, or lacks exact-window coverage.                                                                                | Contribution margin, unit economics, customer LTV, economics-based experiment/diagnosis/comparison/action.                                                 | Verified revenue and refund totals.                                              | Approve the category set and obtain `COMPLETE` coverage for every included category.     |
| `IDENTITY_UNAVAILABLE`          | Required identity is absent, unresolved, rejected, conflicting, or mixed across versions.                                                                                             | Retention, customer LTV, identity funnel, attribution, cohorts, and dependent decisions.                                                                   | Independently verified aggregate finance.                                        | Resolve under one approved identity version; never guess a join.                         |
| `INCOMPLETE_OBSERVATION_WINDOW` | Reporting/cohort horizon, cutoff, grace, or watermark is incomplete.                                                                                                                  | Affected retention/cohort/period comparisons and dependent experiment/diagnosis/action.                                                                    | Complete observations outside the affected source/window.                        | Wait for maturity and issue a new snapshot revision.                                     |
| `DEFINITION_DRIFT`              | Compared cells use different meanings without an approved bridge.                                                                                                                     | Cohort, period, experiment, diagnosis, decision comparison, and scale/stop uses.                                                                           | Same-version standalone observations.                                            | Recompute both sides under one version or approve a versioned bridge.                    |
| `DUPLICATE_RISK`                | Canonical key is duplicated or duplicate status is unresolved.                                                                                                                        | Purchase conversion, revenue, refunds, margin, economics, and dependent decisions.                                                                         | Only metrics from independent unaffected sources.                                | Reconcile to one canonical record and retain append-only lineage.                        |
| `BROKEN_TRACKING`               | Event source is missing, stale, shifted, unreconciled, or known to under/overcount.                                                                                                   | Affected activation, purchase, retention, funnel, attribution, comparison, experiment, and diagnosis uses.                                                 | Independently reconciled finance.                                                | Repair, reconcile, establish watermark coverage, reassess, and snapshot again.           |
| `REFUND_INCOMPLETE`             | Refund lacks lineage or the approved refund horizon is open.                                                                                                                          | Net revenue, refund analysis, margin, unit economics, LTV, and dependent decisions.                                                                        | Gross revenue labeled before refunds.                                            | Link the append-only refund and wait for horizon maturity.                               |
| `CURRENCY_PROVENANCE_MISSING`   | Conversion lacks positive versioned rate, source, reporting currency, or observation time.                                                                                            | Cross-currency revenue, refunds, costs, margin, and dependent decisions.                                                                                   | Same-currency observations that need no conversion.                              | Attach approved exchange-rate provenance.                                                |
| `ATTRIBUTION_INELIGIBLE`        | Claim lacks an eligible linked outcome, approved method/model/window/identity version, non-causal label, or reconciled active-claim state.                                            | Attribution reporting and any dependent experiment, diagnosis, comparison, or action.                                                                      | Independently eligible observed events and financial entries.                    | Approve and link the exact descriptive policy; reconcile or supersede competing claims.  |
| `MINIMUM_SAMPLE_NOT_READY`      | Exact-use threshold is unsigned, unspecified, immature, or unmet.                                                                                                                     | Decision comparison, experiment conclusion, and scale/stop action.                                                                                         | Descriptive counts with observed sample and maturity labels.                     | Pre-register and meet the decision-specific threshold.                                   |

The machine fixture and quality cases contain the exact use identifiers for each row.

## Evaluation order

1. Verify tenant/business scope, launch selection, owner assignments, and immutable versions.
2. Verify approved source authority, clocks, watermarks, canonical keys, and correction/refund
   lineage.
3. Verify required provider-to-canonical event mappings.
4. Verify identity only for uses that depend on resolved entities.
5. Verify finance mappings, currency provenance, refund maturity, and included-cost coverage for
   economics.
6. Verify attribution method/window only for attribution-dependent uses.
7. Verify reporting/cohort maturity and the minimum usable sample.
8. Emit `ELIGIBLE`, `REVIEW_REQUIRED`, or `BLOCKED` for every affected use and pin the result
   in an immutable snapshot.

## Truth-preservation examples

- Broken activation tracking blocks activation and retention explanations but can preserve
  independently reconciled gross revenue.
- Missing cost coverage blocks contribution margin and unit economics but does not erase revenue.
- An identity conflict blocks customer/cohort metrics but not source-reconciled aggregate finance.
- An open attribution window blocks attribution reporting; it does not invalidate the linked
  observed outcome.
- An immature refund horizon allows gross revenue to remain visible only with an explicit
  before-refunds label.
- A low sample remains an observation, not proof of no effect.

Late corrections create a new assessment and snapshot revision. Definition drift is never repaired
by relabeling old output, and blocked evidence cannot authorize diagnosis, spending, publishing, or
any other consequential action.
