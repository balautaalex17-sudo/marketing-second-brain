# First-launch metric definitions

## Versioning rule

This definition set is `1.0.0-draft.1` and is **not approved**. Each definition below has a
stable calculation invariant, but its business-specific event names, rules, clocks, identities,
and thresholds remain open. A semantic change requires a new version, an effective timestamp,
and a `supersedes` link. Historical records and snapshots keep their original version.

Comparisons require identical definition versions. A human-approved bridge may recompute both
periods under one version; otherwise definition drift blocks the comparison.

## Definitions

### Qualified customer

**Definition:** one deduplicated person, customer, or account that satisfies the approved
business-specific eligibility rule during the reporting window.

**Formula:** distinct resolved entities satisfying the approved qualification rule. Anonymous,
conflicting, test, internal, fraudulent, or otherwise excluded entities follow the approved
exclusion rule and are never silently merged.

**Open parameters:** unit of analysis, eligibility evidence, qualification event/state,
exclusions, identity-definition version, and qualification window.

### Activation rate

**Definition:** the share of eligible qualified customers that complete the approved meaningful
first-value event within the activation window.

```text
distinct eligible qualified customers with >=1 unique accepted activation event
-------------------------------------------------------------------------------
qualified customers whose complete activation window has elapsed
```

**Open parameters:** cohort-entry event, activation event(s), activation window, eligible
segments, identity-definition version, and event owner. Completion or signup alone is not called
activation unless the data owner approves it as meaningful value.

### Purchase and purchase conversion

**Definition:** a purchase is one unique accepted behavioral record whose approved business state
means the customer completed the exchange. It is not proof of revenue.

```text
distinct eligible qualified customers with >=1 unique accepted purchase
-----------------------------------------------------------------------
qualified customers whose complete purchase window has elapsed
```

**Open parameters:** accepted event/state mappings, cancellation/test exclusions, customer versus
order counting unit, denominator, purchase window, and duplicate-resolution rule.

### Retention rate

**Definition:** the share of an eligible activated cohort that completes an approved retained-value
event in the declared retention interval.

```text
distinct cohort entities with >=1 unique accepted retained-value event in the interval
---------------------------------------------------------------------------------------
eligible cohort entities whose full retention horizon and late-arrival grace have elapsed
```

**Open parameters:** cohort-entry event, retained-value event(s), horizon/interval, segment,
identity-definition version, cancellation/deletion treatment, and late-arrival grace. Immature
cohorts are excluded and labeled incomplete, never counted as non-retained.

### Revenue

**Definition:** the sum in reporting currency of unique accepted canonical `REVENUE` financial
entries included by the approved recognition rule during the reporting window.

Revenue uses the finance source, not the purchase event. Foreign-currency entries require a
versioned exchange-rate source. Corrections and reversals append linked entries rather than
overwriting accepted history.

**Open parameters:** cash/recognized/other approved basis, included entry mappings, reporting
currency, tax treatment, exchange-rate policy, clock, and finance reconciliation source.

### Refund

**Definition:** the sum in reporting currency of unique accepted canonical `REFUND` financial
entries that link to an earlier revenue/payment record under the approved lineage rule.

Refunds are appended and never delete the original payment. Unlinked refunds or an incomplete
refund horizon block net economics for the affected records/window.

**Open parameters:** refund entry mappings, refund observation horizon, partial/chargeback/credit
treatment, recognition clock, lineage rule, and reporting currency.

### Included costs

**Definition:** the sum in reporting currency of all unique accepted `COST`, `FEE`, `TAX`, or
other approved financial entries whose categories the business definition says are variable and
included in contribution margin.

The category list and allocation rules are business decisions. Missing categories are not zero.
Coverage must name each required category and be `COMPLETE` for the exact window/version before
economics are eligible.

**Open parameters:** included categories, excluded categories, direct/allocation rules, tax/fee
treatment, reporting currency, exchange-rate policy, source, and coverage owner.

### Contribution margin

```text
approved revenue
- approved refunds, credits, chargebacks, and reversals
- approved included costs
= contribution margin
```

**Definition:** the derived amount for one exact reporting window and definition set. It is never
stored as a behavioral event. Its rate, when approved, is contribution margin divided by approved
revenue with a non-zero denominator.

**Open parameters:** exact revenue, refund, and included-cost definition versions; reporting
currency; allocation grain; and rate-denominator policy. Missing included costs block contribution
margin, unit economics, economics-based diagnosis, and customer LTV.

## Reporting window

Every report must pin a business timezone, inclusive start, exclusive end, source cutoff,
late-arrival grace, and snapshot/revision. A metric is complete only when every authoritative
source watermark covers the window through its cutoff. Cohort metrics also require the full
outcome horizon to elapse for each denominator member.

The current reporting timezone, dates, source cutoff, and late-arrival grace are all `OPEN`.

## Minimum sample

No numeric minimum has been approved. Before a decision, pre-register thresholds by use from the
baseline, smallest decision-relevant effect, variance, exposure unit, outcome horizon, and error
tolerance. Until then:

- descriptive counts may be shown with scope and maturity labels;
- comparisons, experiment conclusions, and scale/stop decisions are blocked;
- low counts or empty mature cohorts are not converted into proof of no effect;
- observed sample size is reported separately from the approved minimum.
