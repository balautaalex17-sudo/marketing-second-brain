# Measurement Data-Owner Human Review

## Gate state

- Reviewer role: Measurement data owner
- Existing approval record ID: none
- State: `OPEN_UNSIGNED`
- Candidate label: `MEASUREMENT_M1_PERSISTENCE_CANDIDATE_1`
- M1 migration file SHA-256:
  `f5566ee5621de77da73cb29f3e53bd0531607bc198ee84adb0ed7f23c79412a3`
- Staging record: hosted migration `20260830140231 measurement_m1_persistence`
- Staging state file SHA-256:
  `8e21b981ef89913d7f76809b2590b1aaea9c2c85be05f8032e678a869754a485`

M1 is verified in nonproduction staging and contains no production records. This decision defines
business meaning and quality ownership. It does not deploy M1, authorize live connectors, approve
privacy, establish causality, enable diagnosis, or authorize actions.

## Evidence boundary

Read [Measurement M0](../25_MEASUREMENT_M0.md), [M1 contract mapping](../../active/measurement/M1_CONTRACT_MAPPING.md),
[M1 quality and snapshots](../measurement/M1_QUALITY_AND_SNAPSHOTS.md), [M1 authority](../measurement/M1_RLS_AND_AUTHORITY.md),
and the later [M1 staging state](../../active/measurement/M1_STATE.md).

The persistence candidate keeps behavioral events separate from financial entries, appends refunds
and corrections, versions business definitions, stores attribution as non-causal claims, evaluates
quality per affected use, and pins immutable snapshots. It has no live connector, Product Brain
bridge, Growth Diagnostician, Experiment Ledger persistence, or action authority.

## Business identity and accountable owners

| Decision                     | Human value |
| ---------------------------- | ----------- |
| Tenant ID                    |             |
| Business ID                  |             |
| Launch category and market   |             |
| Primary business objective   |             |
| Accountable data owner       |             |
| Metric-definition approver   |             |
| Source or integration owners |             |
| Financial-definition owner   |             |
| Privacy reviewer reference   |             |
| Review and expiry dates      |             |

## Required definition decisions

Definitions must be versioned, effective-dated, and approved by a business owner/admin. Provider
labels cannot define business truth.

| Definition                          | Required human decision                                                                                                                                                           |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Qualified lead                      | Exact event or rule, exclusions, deduplication unit, identity basis, and window.                                                                                                  |
| Activation                          | At least one business event, subject or account unit, required sequence, exclusions, and time window.                                                                             |
| Retention                           | Cohort-entry event, return events, positive `windowDays`, grace period, cancellation/refund treatment, and observation-completeness rule.                                         |
| Purchase                            | Transaction identity, settlement evidence, event time, currency, correction/refund handling, and distinction from cart, checkout, order-created, webhook, or platform conversion. |
| Revenue                             | Recognition event, gross/net treatment, tax, discount, credits, chargebacks, refunds, currency, exchange-rate source, and timing.                                                 |
| Included costs                      | Every required cost category, such as ad spend, processing, variable cost, fulfilment, discounts, fees, or other costs; missing is unknown, never zero.                           |
| Contribution margin                 | Revenue kinds, included cost categories, reporting currency, calculation window, and coverage standard.                                                                           |
| CAC, CPA, LTV, refund rate, payback | Numerator, denominator, cohort, attribution boundary, window, reporting currency, and minimum coverage.                                                                           |
| Identity resolution                 | Allowed hashed identity kinds, merge/split policy, conflict handling, confidence basis, and prohibited raw identifiers.                                                           |
| Attribution                         | Reporting model, window, outcome link, version, and explicit non-causal label.                                                                                                    |
| Source watermark                    | Expected delay, event-time completeness, receipt-time completeness, gap rule, health owner, and late threshold.                                                                   |

## Quality ownership decisions

The database calculates the status. The data owner approves the definition and required evidence,
not an override that turns blocked data into eligible data.

| Affected use                   | Required evidence or threshold | Accountable owner | Current decision |
| ------------------------------ | ------------------------------ | ----------------- | ---------------- |
| `FUNNEL_ANALYSIS`              |                                |                   | `OPEN`           |
| `ACTIVATION_ANALYSIS`          |                                |                   | `OPEN`           |
| `RETENTION_ANALYSIS`           |                                |                   | `OPEN`           |
| `REVENUE_ANALYSIS`             |                                |                   | `OPEN`           |
| `CONTRIBUTION_MARGIN_ANALYSIS` |                                |                   | `OPEN`           |
| `UNIT_ECONOMICS`               |                                |                   | `OPEN`           |
| `ATTRIBUTION_REPORTING`        |                                |                   | `OPEN`           |
| `EXPERIMENT_ANALYSIS`          |                                |                   | `OPEN`           |
| `GROWTH_DIAGNOSIS`             |                                |                   | `OPEN`           |
| `PERIOD_COMPARISON`            |                                |                   | `OPEN`           |

At minimum, decide how duplicates, identity conflicts, definition drift, incomplete retention
windows, incomplete cost coverage, currency conflict, late records, unhealthy sources, and
cross-source semantic duplicates affect each use. M1 already fails the directly affected uses
closed. Cross-source semantic equivalence remains a human reconciliation boundary and is never
auto-merged.

## Release criteria for the data-owner gate

- [ ] All business and owner fields above are complete.
- [ ] Activation, retention, purchase, revenue, included-cost, and contribution-margin definitions
      are explicit and versioned.
- [ ] Identity, attribution, currency, refund, chargeback, and exchange-rate rules are explicit.
- [ ] Every affected use has an evidence threshold, owner, and review date.
- [ ] The initial import sources, source versions, mapping owners, watermarks, and reconciliation
      procedures are named.
- [ ] The data owner accepts row-isolated import behavior and the handling of rejected rows.
- [ ] Manual evidence cannot claim `COMPLETE`; any future trusted connector has a separate approval.
- [ ] No attribution claim is described as causal or incremental.
- [ ] The first launch category is within the defined measurement and privacy scope.
- [ ] A rollback, correction, late-data, snapshot-revision, and incident procedure exists.

## Human decision form

- Data owner name and role: ____________________
- Business owner/admin approver: ____________________
- Review date and timezone: ____________________
- Definition versions attached: ____________________
- Quality policy version attached: ____________________
- Initial sources and reconciliation owners attached: [ ] Yes [ ] No
- Overall decision: [ ] `ACCEPT_DEFINITIONS_FOR_NONPRODUCTION_VALIDATION`
  [ ] `ACCEPT_DEFINITIONS_FOR_STATED_PRODUCTION_SCOPE`
  [ ] `CHANGES_REQUIRED` [ ] `REJECT`
- Explicitly excluded uses: ____________________
- Conditions and next review date: ____________________
- Signature or accountable approval reference: ____________________

**Recorded state:** `OPEN_UNSIGNED`. Until the definitions and per-use policy are approved, growth
diagnosis, unit economics, experiment interpretation, and consequential actions remain blocked.
