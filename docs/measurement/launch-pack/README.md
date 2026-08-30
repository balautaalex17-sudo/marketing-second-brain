# First-launch Measurement pack

## Decision status

`DRAFT_OPEN_DECISIONS` as of 2026-08-30. No launch category, real test business,
data owner, reporting currency, timezone, event mapping, metric threshold, or human
approval was found in the repository.

The repository gives a prioritized category list, not a selection. It also describes
Nexas Work only as a possible laboratory hypothesis. The controlling records still say
to select the first launch category and name its data owner:

- [Project state](../../../STATE.md), Immediate next actions, item 3;
- [Risks, open questions, and assumptions](../../16_RISKS_OPEN_QUESTIONS_AND_ASSUMPTIONS.md),
  Main open questions, item 1;
- [Objectives](../../../OBJECTIVES.md), Initial launch categories;
- [Decision log](../../../experience/DECISIONS.md), Measurement decision dated 2026-08-29.

Therefore this pack does not name a category or fabricate measured values. It supplies a
compact approval form, calculation contracts, and deterministic block rules that can be
completed for the first real business.

## Pack contents

| Artifact                                                                                         | Purpose                                                                                              |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| [Launch decision form](FIRST_LAUNCH_DECISION_FORM.md)                                            | Records the business/category choice, owners, clocks, sources, mappings, thresholds, and signatures. |
| [Metric definitions](METRIC_DEFINITIONS.md)                                                      | Defines the stable formula and the still-open business parameters for each required metric.          |
| [Quality policy](QUALITY_POLICY.md)                                                              | States which downstream uses must stop when data is unsafe.                                          |
| [Pack schema](../../../schemas/measurement/launch-pack/measurement-launch-pack.schema.json)      | Machine-readable shape for the decision and definition pack.                                         |
| [Quality-case schema](../../../schemas/measurement/launch-pack/quality-policy-cases.schema.json) | Machine-readable shape for deterministic quality examples.                                           |
| [Open pack fixture](../../../fixtures/measurement/launch-pack/open-launch-pack.v1.json)          | Truthful unsigned fixture with every unapproved choice still open.                                   |
| [Quality cases](../../../fixtures/measurement/launch-pack/quality-policy-cases.v1.json)          | Expected blocks and preserved uses for each required failure mode.                                   |
| [Validation tests](../../../tests/measurement-launch-pack/launch-pack.test.mjs)                  | Checks schemas, fixtures, invariants, quality mappings, and local links.                             |

## Terms

- **Definition version:** an immutable identifier for one exact metric meaning. A semantic
  change creates a new version instead of rewriting history.
- **Qualified customer:** the approved customer or account unit that satisfies the
  business-specific eligibility rule. That rule is currently open.
- **Observation window:** the declared period in which an outcome can occur. A cohort is
  mature only after its full window and late-arrival cutoff have elapsed.
- **Minimum sample:** the pre-approved amount of eligible evidence required for a stated
  decision use. No numeric minimum is approved here.
- **Affected-use blocking:** unreliable data blocks only the analyses that depend on it;
  independent verified observations remain usable.

## Promotion gate

The pack remains blocked for launch use until every open field in the decision form is
resolved, all metric definitions receive immutable approved versions, data-quality owners
confirm source coverage, minimum samples are pre-registered for the intended decisions, and
all three human approval roles sign the exact definition-set version.

This pack extends, but does not replace, [Measurement M0](../../25_MEASUREMENT_M0.md) or the
[M1 quality and snapshot rules](../M1_QUALITY_AND_SNAPSHOTS.md). Purchase remains a behavioral
observation, revenue/refunds/costs remain financial entries, and contribution margin remains a
derived value rather than an event.
