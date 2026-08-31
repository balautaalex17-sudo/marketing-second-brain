# First-launch definition registry

## Status and versioning

Definition set `1.2.0-draft.1` is structurally complete and humanly unapproved. The formulas and
truth-domain boundaries below are fixed contracts; every business-specific value named under
“Open parameters” is unresolved in the machine fixture.

Each approved record needs an inclusive effective start and optional exclusive end. Any change to
meaning, mapping, identity, clock, formula, window, category set, allocation, or exclusion creates a
new version with a `supersedes` link. Historical events, financial entries, quality assessments,
and snapshots retain the version that governed them. Comparisons require one definition version or
an explicit approved bridge that recomputes both sides.

## Truth domains

| Domain     | Records                                                                                | Boundary                                                                                              |
| ---------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Behavioral | Customer-establishing, qualification, activation, purchase, and retention observations | They state what was observed under an approved event mapping; purchase does not prove revenue.        |
| Financial  | Revenue, refund, credit, chargeback, reversal, cost, fee, and tax entries              | They remain append-only and separate from behavioral events; missing entries are unknown, never zero. |
| Derived    | Qualified activation, rates, contribution margin, and attribution claims               | They reference immutable inputs and versions; they never overwrite inputs or imply causality.         |

## Entity and behavioral definitions

### Customer

One deduplicated resolved person, customer, or account whose approved business relationship evidence
establishes customer status at the event time. A lead, signup, anonymous visitor, or provider label
is not automatically a customer.

```text
count_distinct(resolved_entity where approved_customer_status_rule is true)
```

Open parameters: `entity_unit`, `customer_start_evidence`, `customer_end_rule`,
`identity_definition_version`, `deduplication_key_rule`,
`test_internal_and_fraud_exclusions`, and `effective_window`.

### Qualified customer

One customer that satisfies the approved eligibility rule in the qualification window. Qualification
is business-specific and cannot be borrowed from a provider label or another tenant.

```text
count_distinct(customer where approved_qualification_rule is true)
```

Open parameters: `customer_definition_version`, `unit_of_analysis`, `eligibility_rule`,
`qualification_event_or_state`, `exclusion_rule`, `identity_definition_version`,
`qualification_window`, and `effective_window`.

### Activation

One unique accepted behavioral observation showing that the approved customer unit reached the
business-defined first meaningful value state. Signup, install, page view, or task completion is not
activation unless the data owner approves that meaning.

```text
count_distinct(canonical_activation_observation_id where approved_activation_rule is true)
```

Open parameters: `activation_event_definition_version`, `meaningful_value_rule`,
`required_sequence_or_state`, `activation_clock`, `duplicate_resolution_rule`,
`exclusion_rule`, and `effective_window`.

### Qualified activation

One deduplicated qualified customer linked to an independently accepted activation within a complete
activation window. It is a derived qualification state, not a provider event or financial outcome.

```text
count_distinct(qualified_customer linked_to accepted_activation
               within complete_activation_window)
```

Open parameters: `qualified_customer_definition_version`, `activation_definition_version`,
`cohort_entry_event`, `activation_window`, `identity_definition_version`,
`eligible_segment_and_exclusions`, `maturity_rule`, and `effective_window`.

### Activation rate

```text
distinct qualified activations
-----------------------------------------------
qualified customers with complete activation window
```

Open parameters: `qualified_activation_definition_version`, `cohort_entry_event`,
`activation_event_names`, `activation_window`, `eligible_segments`,
`identity_definition_version`, `event_owner`, and `effective_window`.

### Purchase

One unique accepted behavioral observation whose approved business state means an exchange was
completed. Cart, checkout start, order creation, webhook delivery, or a platform conversion label is
not a purchase without the approved mapping. A purchase still does not prove revenue.

```text
count_distinct(canonical_purchase_observation_id where approved_purchase_state_rule is true)
```

Open parameters: `purchase_event_definition_version`, `completed_exchange_state_rule`,
`transaction_identity_rule`, `purchase_clock`, `cancellation_test_and_fraud_exclusions`,
`duplicate_resolution_rule`, and `effective_window`.

### Purchase conversion

```text
distinct eligible qualified customers with an accepted purchase
----------------------------------------------------------------
qualified customers with complete purchase window
```

Open parameters: `purchase_definition_version`, `accepted_purchase_event_names`,
`purchase_state_rule`, `cancellation_and_test_exclusions`, `eligible_denominator`,
`purchase_window`, `duplicate_resolution_rule`, and `effective_window`.

### Retention

One unique accepted behavioral observation showing that an eligible cohort entity returned to the
approved retained-value state in the declared interval. Absence before the full horizon and
late-arrival grace elapse is incomplete, not non-retention.

```text
count_distinct(cohort_entity linked_to accepted_retained_value_observation
               in approved_interval)
```

Open parameters: `retention_event_definition_version`, `cohort_entry_definition_version`,
`retained_value_rule`, `retention_horizon_and_interval`,
`identity_definition_version`, `cancellation_refund_deletion_treatment`,
`late_arrival_grace`, `maturity_rule`, and `effective_window`.

### Retention rate

```text
distinct retained cohort entities
---------------------------------
mature eligible cohort entities
```

Open parameters: `retention_definition_version`, `cohort_entry_event`,
`retained_value_event_names`, `retention_horizon_and_interval`, `eligible_segment`,
`identity_definition_version`, `late_arrival_grace`, and `effective_window`.

## Financial definitions

### Revenue

The reporting-currency sum of unique accepted canonical `REVENUE` financial entries included by
the approved recognition rule. Revenue comes from the authoritative finance source, not purchase
events. Corrections and reversals append linked records.

```text
sum(unique accepted revenue entries converted under approved rate provenance)
```

Open parameters: `recognition_basis`, `included_revenue_entry_mappings`,
`reporting_currency`, `tax_treatment`, `exchange_rate_policy`,
`finance_reconciliation_source`, `recognition_clock`, `correction_and_reversal_rule`, and
`effective_window`.

### Refunds

The reporting-currency sum of unique accepted canonical `REFUND` entries linked to earlier
revenue/payment records. Refunds are appended; they never delete or rewrite the original entry.
Unlinked refunds and immature refund horizons block net economics.

```text
sum(unique accepted linked refund entries converted under approved rate provenance)
```

Open parameters: `included_refund_entry_mappings`, `refund_observation_horizon`,
`credit_chargeback_and_partial_refund_treatment`, `recognition_clock`, `lineage_rule`,
`reporting_currency`, `refund_source_and_reconciliation_rule`, and `effective_window`.

### Included costs

The reporting-currency sum of all unique accepted cost, fee, tax, discount, fulfillment, processing,
ad-spend, or other entries in the approved contribution-margin category set. The category set and
allocation grain are business decisions. Every required category needs complete exact-window
coverage; absent cost data is not zero.

Open parameters: `included_cost_categories`, `excluded_cost_categories`,
`direct_and_allocation_rules`, `tax_and_fee_treatment`, `reporting_currency`,
`coverage_owner`, `cost_source_and_reconciliation_rule`, `coverage_standard`, and
`effective_window`.

### Contribution margin

```text
approved revenue
- approved refunds, credits, chargebacks, and reversals
- approved included costs
= contribution margin
```

Contribution margin is a derived financial value for one exact reporting window and definition set,
never a behavioral event. Its rate may be calculated only under an approved non-zero denominator
policy.

Open parameters: `revenue_definition_version`, `refund_definition_version`,
`included_cost_definition_version`, `reporting_currency`, `allocation_grain`,
`rate_denominator_policy`, `reporting_window_definition_version`, `coverage_standard`, and
`effective_window`.

## Time, attribution, and evidence definitions

### Attribution window

The time boundary in which an eligible touchpoint may be included in a versioned descriptive claim
linked to an independently observed same-business outcome. Click, view, and other touchpoint classes
may require different durations. Inclusion does not prove causality or incrementality.

```text
eligible touchpoint time is within its approved duration before linked outcome time
```

Open parameters: `window_anchor_outcome`, `eligible_touchpoint_kinds`,
`click_through_duration`, `view_through_duration`, `other_touch_duration_rules`,
`timezone_and_clock`, `late_arrival_grace`, `identity_definition_version`,
`attribution_model_version`, and `effective_window`.

### Reporting window

One report pins the business timezone, inclusive start, exclusive end, authoritative-source cutoff,
late-arrival grace, and immutable snapshot/revision. Cohort metrics also wait for each denominator
member’s full outcome horizon.

Open parameters: `timezone`, `window_start_inclusive`, `window_end_exclusive`,
`source_cutoff`, and `late_arrival_grace`.

### Minimum usable sample

The smallest mature, eligible evidence set approved in advance for one exact decision use. It is not
one universal number. The observed sample and approved minimum are reported separately.

Open parameters: `decision_use`, `eligible_unit`, `numeric_threshold`, `baseline`,
`smallest_decision_relevant_effect`, `expected_variance`, `outcome_horizon`,
`false_positive_and_false_negative_tolerance`, and `method_evidence`.

Until a threshold is approved and met, descriptive counts may be shown with scope and maturity
labels, while comparisons, experiment conclusions, and scale/stop decisions remain blocked.
