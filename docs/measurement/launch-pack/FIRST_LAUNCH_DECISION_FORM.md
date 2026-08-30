# First-launch human decision form

## Current disposition

**OPEN. Do not infer, prefill, or sign on behalf of a human.** This form has no selected category,
real business, assigned owner, launch date, metric target, denominator, event mapping, attribution
duration, reporting window, currency, minimum sample, or approval.

Complete it with the accountable humans before collecting a launch baseline or using a result for a
comparison, diagnosis, experiment conclusion, or action.

## 1. Business and decision scope

| Required human decision                          | Entry | Status |
| ------------------------------------------------ | ----- | ------ |
| Launch category                                  |       | OPEN   |
| Real test business legal/display name            |       | OPEN   |
| Tenant ID                                        |       | OPEN   |
| Business ID                                      |       | OPEN   |
| Primary customer job                             |       | OPEN   |
| Business and billing model                       |       | OPEN   |
| Decision this measurement may support            |       | OPEN   |
| Outcome hierarchy                                |       | OPEN   |
| Baseline or comparator                           |       | OPEN   |
| Earliest measurement-effective date, if approved |       | OPEN   |
| Explicitly excluded uses                         |       | OPEN   |

Prioritized categories in the objectives are candidates, not a selection. Nexas Work remains a
possible laboratory hypothesis, not the chosen business.

## 2. Responsibility assignments

| Required role               | Human assignee/reference | Status |
| --------------------------- | ------------------------ | ------ |
| Business decision owner     |                          | OPEN   |
| Data owner                  |                          | OPEN   |
| Measurement reviewer        |                          | OPEN   |
| Identity-resolution owner   |                          | OPEN   |
| Financial-coverage owner    |                          | OPEN   |
| Source-reconciliation owner |                          | OPEN   |
| Attribution reviewer        |                          | OPEN   |
| Change-control owner        |                          | OPEN   |
| Release owner               |                          | OPEN   |

The data owner approves business meaning, mappings, clocks, exclusions, and quality acceptance. The
financial-coverage owner approves revenue/refund/cost semantics and completeness. Source or platform
labels never assign these responsibilities.

## 3. Source authority

Complete one row for every source. Add rows rather than combining sources with different grains,
keys, clocks, or owners.

| Source class | Provider/source identity | Authority grain | Canonical key | Source clock | Expected latency | Duplicate rule | Reconciliation target/cadence | Owner | Effective window | Status |
| ------------ | ------------------------ | --------------- | ------------- | ------------ | ---------------- | -------------- | ----------------------------- | ----- | ---------------- | ------ |
| Behavioral   |                          |                 |               |              |                  |                |                               |       |                  | OPEN   |
| Financial    |                          |                 |               |              |                  |                |                               |       |                  | OPEN   |

## 4. Provider-to-canonical event mappings

A canonical concept without an approved provider mapping remains open. Record every provider event
name, boolean/state rule, event clock, idempotency key, exclusions, owner, effective window, and
superseded version.

| Canonical concept    | Provider event name(s) | Mapping/state rule | Event clock | Idempotency key | Exclusions | Approved version | Effective window | Status |
| -------------------- | ---------------------- | ------------------ | ----------- | --------------- | ---------- | ---------------- | ---------------- | ------ |
| Customer established |                        |                    |             |                 |            |                  |                  | OPEN   |
| Qualified customer   |                        |                    |             |                 |            |                  |                  | OPEN   |
| Activation           |                        |                    |             |                 |            |                  |                  | OPEN   |
| Purchase             |                        |                    |             |                 |            |                  |                  | OPEN   |
| Retention            |                        |                    |             |                 |            |                  |                  | OPEN   |

## 5. Definition parameters and immutable versions

Use [the definition registry](METRIC_DEFINITIONS.md). Every row needs all listed open parameters,
an owner, inclusive effective start, optional exclusive end, and `supersedes` when applicable.

| Definition           | Exact business parameters | Approved version | Effective window | Status |
| -------------------- | ------------------------- | ---------------- | ---------------- | ------ |
| Customer             |                           |                  |                  | OPEN   |
| Qualified customer   |                           |                  |                  | OPEN   |
| Activation           |                           |                  |                  | OPEN   |
| Qualified activation |                           |                  |                  | OPEN   |
| Activation rate      |                           |                  |                  | OPEN   |
| Purchase             |                           |                  |                  | OPEN   |
| Purchase conversion  |                           |                  |                  | OPEN   |
| Retention            |                           |                  |                  | OPEN   |
| Retention rate       |                           |                  |                  | OPEN   |
| Revenue              |                           |                  |                  | OPEN   |
| Refunds              |                           |                  |                  | OPEN   |
| Included costs       |                           |                  |                  | OPEN   |
| Contribution margin  |                           |                  |                  | OPEN   |
| Attribution window   |                           |                  |                  | OPEN   |

## 6. Attribution boundary

Attribution is optional, versioned, descriptive, and non-causal. It must link to an independently
observed same-business event or financial entry.

| Required human decision                     | Entry | Status |
| ------------------------------------------- | ----- | ------ |
| Eligible linked outcome type(s)             |       | OPEN   |
| Allowed attribution method(s)               |       | OPEN   |
| Model/version                               |       | OPEN   |
| Window anchor/outcome clock                 |       | OPEN   |
| Eligible touchpoint kinds                   |       | OPEN   |
| Click-through duration                      |       | OPEN   |
| View-through duration                       |       | OPEN   |
| Other touchpoint duration rules             |       | OPEN   |
| Timezone and late-arrival grace             |       | OPEN   |
| Identity-definition version                 |       | OPEN   |
| Confidence basis                            |       | OPEN   |
| Equivalent active-claim reconciliation rule |       | OPEN   |
| Effective window and superseded policy      |       | OPEN   |
| Attribution reviewer                        |       | OPEN   |

No value here may be described as incremental or causal unless a separate approved causal design
supports that conclusion. This pack grants no such authority.

## 7. Reporting window and finance

| Required human decision                       | Entry | Status |
| --------------------------------------------- | ----- | ------ |
| Business reporting timezone                   |       | OPEN   |
| Window start, inclusive                       |       | OPEN   |
| Window end, exclusive                         |       | OPEN   |
| Source cutoff                                 |       | OPEN   |
| Late-arrival grace                            |       | OPEN   |
| Immutable snapshot/revision                   |       | OPEN   |
| Reporting currency                            |       | OPEN   |
| Revenue-recognition basis and clock           |       | OPEN   |
| Refund observation horizon and treatment      |       | OPEN   |
| Included-cost categories and allocation rules |       | OPEN   |
| Coverage standard                             |       | OPEN   |
| Exchange-rate source/version, if needed       |       | OPEN   |

## 8. Minimum usable samples

Do not copy a generic number. Pre-register each threshold from the baseline, eligible unit,
smallest decision-relevant effect, expected variance, outcome horizon, and accepted
false-positive/false-negative risk.

| Decision use                 | Eligible unit | Numeric threshold | Baseline/effect/variance/horizon | Method evidence | Status |
| ---------------------------- | ------------- | ----------------- | -------------------------------- | --------------- | ------ |
| Descriptive launch readout   |               |                   |                                  |                 | OPEN   |
| Funnel/conversion comparison |               |                   |                                  |                 | OPEN   |
| Mature retention cohort      |               |                   |                                  |                 | OPEN   |
| Economics comparison         |               |                   |                                  |                 | OPEN   |
| Experiment conclusion        |               |                   |                                  |                 | OPEN   |

Until an exact-use threshold is approved and met, show only scoped descriptive counts with the
observed sample and maturity label.

## 9. Quality and change-control evidence

| Required evidence              | Identifier/version | Status   |
| ------------------------------ | ------------------ | -------- |
| Definition set                 | `1.2.0-draft.1`    | UNSIGNED |
| Quality policy                 | `1.2.0-draft.1`    | UNSIGNED |
| Attribution policy/window      | `1.2.0-draft.1`    | UNSIGNED |
| Use-eligibility policy         | `1.2.0-draft.1`    | UNSIGNED |
| Change-control policy          | `1.2.0-draft.1`    | UNSIGNED |
| Identity definition/state      |                    | OPEN     |
| Source watermark(s)            |                    | OPEN     |
| Financial coverage             |                    | OPEN     |
| Immutable Measurement snapshot |                    | OPEN     |
| Approval-subject SHA-256       |                    | OPEN     |

Confirm every rule in [the quality policy](QUALITY_POLICY.md) and every immutable-version rule in
[approval and change control](APPROVAL_AND_CHANGE_CONTROL.md).

## 10. Human approvals

Each signature must identify the same exact approval-subject hash. Blank or missing means
unapproved.

| Role                    | Name | Signature/reference | Signed at | Approval-subject hash | Status   |
| ----------------------- | ---- | ------------------- | --------- | --------------------- | -------- |
| Data owner              |      |                     |           |                       | UNSIGNED |
| Business owner or admin |      |                     |           |                       | UNSIGNED |
| Measurement reviewer    |      |                     |           |                       | UNSIGNED |

A completed form still does not enable spend, publishing, diagnosis, experiment execution, or
production deployment. Those require their own approved authority and evidence.
