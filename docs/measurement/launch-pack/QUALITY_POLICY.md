# First-launch quality and block policy

## Policy status

Version `1.0.0-draft.1` is deterministic but unsigned. It follows Measurement M0's affected-use
rule: fail closed only for analyses that depend on unsafe evidence. A blocked metric cannot support
a diagnosis, comparison, experiment conclusion, or economic action merely because another metric
is healthy.

## Required blocks

| Trigger                                                             | Blocked uses                                                                                        | Preserved use when independently verified                                | Required resolution                                                                                |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| Human approval missing for a definition set                         | Every decision-oriented metric and comparison                                                       | Raw, clearly labeled staging diagnostics only                            | Named humans sign the exact definition and quality-policy versions.                                |
| Included cost coverage missing, partial, or unavailable             | Contribution margin, unit economics, economics-based diagnosis, customer LTV                        | Verified gross revenue and refund totals                                 | Name every included category and obtain `COMPLETE` coverage for the exact window/version.          |
| Identity missing, unresolved, rejected, or conflicting              | Retention, customer LTV, cohort comparison, identity-dependent funnel/attribution                   | Independently verified aggregate revenue                                 | Resolve identity under one approved identity-definition version; never guess a join.               |
| Cohort/reporting window or source watermark incomplete              | Affected cohort, retention, time comparison, and dependent diagnosis                                | Complete, non-cohort observations outside the affected source/window     | Wait for full horizon and late-arrival grace, then issue a new snapshot revision.                  |
| Definition version drift                                            | Period/cohort/experiment comparison and diagnosis using the comparison                              | Same-version standalone observations                                     | Recompute both sides under one approved version or approve an explicit bridge.                     |
| Duplicate status unassessed/conflicting or duplicate key unresolved | Purchase conversion, revenue, refunds, contribution margin, and dependent diagnosis/experiments     | A metric from an independent, unaffected source only                     | Reconcile source IDs/idempotency keys and retain one canonical record plus linked lineage.         |
| Broken, missing, stale, or materially shifted event tracking        | The affected funnel/activation/purchase/retention metric and every diagnosis or experiment using it | Independently verified finance observations when their source is healthy | Repair tracking, reconcile against authority, establish a complete watermark, then snapshot again. |
| Refund entry unlinked or refund horizon incomplete                  | Net revenue, contribution margin, LTV, economics comparison                                         | Gross revenue labeled before refunds                                     | Link append-only refund lineage and wait for the approved horizon.                                 |
| Currency conversion lacks versioned provenance                      | Cross-currency revenue, refunds, costs, margin, and dependent diagnosis                             | Same-currency observations not requiring conversion                      | Supply reporting currency, positive rate, source, and observation time.                            |
| Minimum sample unapproved or unmet                                  | Decision comparison, experiment conclusion, and scale/stop action                                   | Descriptive counts labeled with the observed sample                      | Pre-register and meet the threshold for the exact decision use.                                    |

## Evaluation order

1. Verify tenant/business ownership and immutable definition versions.
2. Verify source health, clocks, watermarks, canonical keys, and correction/refund lineage.
3. Verify identity only for identity-dependent uses.
4. Verify finance mapping, currency provenance, refund maturity, and cost coverage for economics.
5. Verify reporting/cohort maturity and minimum sample.
6. Produce per-use `ELIGIBLE`, `REVIEW_REQUIRED`, or `BLOCKED` decisions and pin them in an
   immutable snapshot.

Never use zero to replace missing identity, cost, refund, event, or incomplete-window evidence.
Late corrections create a new revision with partial comparability until the affected report is
recomputed. Definition drift is not repaired by relabeling an old metric.

## Diagnosis boundary

“Broken tracking blocks affected diagnosis” means the diagnosis cannot use a damaged metric as
evidence. It does not mean every business observation disappears. For example, an activation-event
outage blocks activation and funnel explanations; independently reconciled finance may still state
gross revenue, but cannot prove why it changed or authorize an acquisition-scale decision.
