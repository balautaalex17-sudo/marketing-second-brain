# First-launch decision form

## Current disposition

**OPEN. Do not infer or sign on behalf of a human.** No repository record approves a first
launch category or real test business. Complete this form with the named business data owner
before collecting a launch baseline or comparing results.

## 1. Business decision

| Required field                                    | Human entry | Status |
| ------------------------------------------------- | ----------- | ------ |
| Launch category                                   |             | OPEN   |
| Real test business legal/display name             |             | OPEN   |
| Tenant ID                                         |             | OPEN   |
| Business ID                                       |             | OPEN   |
| Primary customer job                              |             | OPEN   |
| Business model and billing model                  |             | OPEN   |
| Primary launch decision this measurement supports |             | OPEN   |
| Outcome hierarchy                                 |             | OPEN   |
| Fixed baseline or comparator                      |             | OPEN   |

The current prioritized candidates are SaaS/web applications, educational products, mobile
applications, and subscriptions/digital products. This list is not an approval. “Nexas Work”
is also not selected; the repository records it only as a possible laboratory hypothesis.

## 2. Owners and source authority

| Required field                          | Human entry | Status |
| --------------------------------------- | ----------- | ------ |
| Business decision owner                 |             | OPEN   |
| Data owner                              |             | OPEN   |
| Measurement reviewer                    |             | OPEN   |
| Identity-resolution owner               |             | OPEN   |
| Financial-coverage owner                |             | OPEN   |
| Authoritative behavioral source(s)      |             | OPEN   |
| Authoritative billing/finance source(s) |             | OPEN   |
| Source reconciliation owner and cadence |             | OPEN   |

The data owner approves definitions and data quality. Source/platform labels alone do not
prove authority; each source must name its grain, key, clock, expected latency, duplicate rule,
and reconciliation target.

## 3. Clocks, identities, and finance

| Required field                                        | Human entry | Status |
| ----------------------------------------------------- | ----------- | ------ |
| Business reporting timezone                           |             | OPEN   |
| Reporting currency                                    |             | OPEN   |
| Window start/end convention                           |             | OPEN   |
| Source cutoff and late-arrival grace                  |             | OPEN   |
| Qualified-customer unit: person, customer, or account |             | OPEN   |
| Identity-definition version                           |             | OPEN   |
| Revenue-recognition basis                             |             | OPEN   |
| Refund observation horizon                            |             | OPEN   |
| Included cost categories and allocation rules         |             | OPEN   |
| Exchange-rate source/version, if needed               |             | OPEN   |

## 4. Business-specific metric parameters

Use [Metric definitions](METRIC_DEFINITIONS.md) for the formulas. Enter exact event/financial
mappings and create one immutable approved version for each row.

| Metric                           | Exact mappings/parameters | Approved version | Status |
| -------------------------------- | ------------------------- | ---------------- | ------ |
| Qualified customer               |                           |                  | OPEN   |
| Activation                       |                           |                  | OPEN   |
| Purchase and purchase conversion |                           |                  | OPEN   |
| Retention                        |                           |                  | OPEN   |
| Revenue                          |                           |                  | OPEN   |
| Refund                           |                           |                  | OPEN   |
| Included costs                   |                           |                  | OPEN   |
| Contribution margin              |                           |                  | OPEN   |

## 5. Minimum samples and stopping rules

Do not copy a generic number into this section. Pre-register a threshold for each decision use
from its baseline, smallest decision-relevant effect, expected variance, exposure unit, horizon,
and acceptable false-positive/false-negative risk.

| Decision use                 | Eligible unit | Numeric threshold | Method/evidence | Status |
| ---------------------------- | ------------- | ----------------- | --------------- | ------ |
| Descriptive launch readout   |               |                   |                 | OPEN   |
| Funnel/conversion comparison |               |                   |                 | OPEN   |
| Mature retention cohort      |               |                   |                 | OPEN   |
| Economics comparison         |               |                   |                 | OPEN   |
| Experiment conclusion        |               |                   |                 | OPEN   |

Until a threshold is approved, show only clearly labeled descriptive counts and block a
decision-oriented comparison. A small or immature sample is not evidence of zero effect.

## 6. Quality acceptance

Confirm all rules in [Quality policy](QUALITY_POLICY.md). Record the exact quality-policy
version, definition-set version, source watermark, financial-coverage record, identity version,
and snapshot hash used for the decision.

| Required evidence              | Identifier/version | Status   |
| ------------------------------ | ------------------ | -------- |
| Definition set                 | `1.0.0-draft.1`    | UNSIGNED |
| Quality policy                 | `1.0.0-draft.1`    | UNSIGNED |
| Identity state                 |                    | OPEN     |
| Source watermark(s)            |                    | OPEN     |
| Financial coverage             |                    | OPEN     |
| Immutable Measurement snapshot |                    | OPEN     |

## 7. Human approvals

Signing means the reviewer inspected the exact versions above. Blank or missing approval means
not approved.

| Role                    | Name | Signature/reference | Signed at | Status   |
| ----------------------- | ---- | ------------------- | --------- | -------- |
| Data owner              |      |                     |           | UNSIGNED |
| Business owner or admin |      |                     |           | UNSIGNED |
| Measurement reviewer    |      |                     |           | UNSIGNED |
