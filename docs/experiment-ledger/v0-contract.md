# Experiment Ledger v0 Contract

## Purpose

The ledger preserves what was diagnosed, predicted, designed, observed, and learned without allowing
hindsight or one surprising result to rewrite the record. Each public constructor returns a deeply
frozen object. A later lifecycle state or lesson state is a new frozen projection, not an in-place
mutation.

## Contract map

| Contract             | Required meaning                                                                                                             |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Diagnosis reference  | Generic or reconciled diagnosis identity, hash, owner scope, and contract version.                                           |
| Hypothesis           | Falsifiable statement, mechanism, predicted direction, disconfirmation, evidence, and pre-test confidence.                   |
| Experiment design    | Method and comparison selected before exposure.                                                                              |
| Intervention         | Exact version and intentionally changed variables; `OFFLINE_CONTRACT_ONLY`.                                                  |
| Variants             | Control, treatment, or observed baseline with exact intervention links and allocation.                                       |
| Assignment           | Unit, method, allocation, stratification, and randomization salt hash when randomized.                                       |
| Exposure             | Population, eligibility, exclusions, dates, and min/max exposure; no action authority.                                       |
| Budget               | Currency, experiment and daily caps, approval reference, and `spend_authorized: false`.                                      |
| Primary metric       | One versioned decision metric, window, direction, and minimum useful effect.                                                 |
| Guardrail metrics    | Versioned harm checks. Every guardrail is required before scaling review.                                                    |
| Stop conditions      | Pre-registered success, futility, harm, tracking, budget, time, or exposure thresholds.                                      |
| Analysis plan        | Estimand, method, minimum sample, confidence level, exclusions, missing-data policy, and decision rule.                      |
| Measurement snapshot | Snapshot ID and SHA-256 hash with exact metric versions and quality assessments.                                             |
| Result               | Scope and pin replay, measurement integrity, sample, primary and guardrail outcomes, economics, deviations, and confounders. |
| Causal status        | Strongest design or evidence classification justified by deterministic integrity rules.                                      |
| Commercial effect    | Revenue and contribution-margin assessment with no automatic causal claim.                                                   |
| Lesson candidate     | Business-scoped observation with explicit conditions and evidence references.                                                |
| Next decision        | Advisory-only recommendation; never execution authority.                                                                     |

## Mandatory pins

Every experiment definition contains:

```text
product_context_hash
product_memory_snapshot_hash
professional_release_hash
route_plan_hash
measurement_snapshot_hash
diagnosis_hash
metric_definition_versions
quality_assessment_ids
```

All hashes are lowercase SHA-256 values. Result submission must replay the same pins exactly. A result
from another experiment, tenant, business, or context fails before analysis. Observed metric versions
are recorded separately so a legitimate definition change can be classified as compatible or
incomparable without silently rewriting the original pins. Any changed definition requires a written
rationale and a compatibility assessment ID already pinned in the Measurement snapshot.

## Result integrity

Experiment Ledger v0 accepts one immutable final result per experiment. A duplicate experiment result,
result ID, or submission key fails. Result submission is available only after `STOPPED` or `COMPLETED`.
An early stop is valid only when it names a pre-registered condition and its recorded value satisfies
the pre-registered operator and threshold. `STOPPED` requires that evidence, while `COMPLETED` rejects
an early-stop claim. Tracking and guardrail stops must also agree with the submitted tracking or
guardrail outcome. Actual exposure cannot exceed the pre-registered maximum.

The caller must report every guardrail exactly once. A guardrail can be `PASSED`, `FAILED`, `MISSING`,
`IMMATURE`, or `INVALID`; omitting the record is not treated as safety.

An observed comparative primary metric must include control, treatment, effect, and a consistent
sample size. Randomized and quasi-experimental results also require an uncertainty interval.

## Causal classification

| Condition                                                                   | Causal status               | Boundary                                                                          |
| --------------------------------------------------------------------------- | --------------------------- | --------------------------------------------------------------------------------- |
| Valid randomized design and integrity                                       | `RANDOMIZED_EXPERIMENT`     | Describes evidence design; it does not automatically claim the effect was caused. |
| Valid quasi-experimental design                                             | `QUASI_EXPERIMENTAL`        | Requires assignment and exposure integrity.                                       |
| Observational or before/after comparison                                    | `OBSERVATIONAL_ASSOCIATION` | Association only.                                                                 |
| Platform attribution or descriptive evidence                                | `DESCRIPTIVE_ONLY`          | Reporting evidence is not incrementality.                                         |
| Simulation or failed protocol integrity                                     | `CAUSAL_NOT_ESTABLISHED`    | Simulated results are never causal.                                               |
| Tracking failure, invalid primary measurement, or incomparable metric drift | `INVALID_MEASUREMENT`       | Effect comparison is invalid and creates no lesson candidate.                     |
| Immature primary outcome or too-small sample                                | `INSUFFICIENT_SAMPLE`       | No winner is selected.                                                            |

Every analysis sets `causal_effect_claimed: false`. This package classifies evidence strength and
produces review material; it does not autonomously assert causal effects.

## Safety and economics

The advisory decision fails closed in this order:

1. Fix invalid measurement.
2. Collect more data for an insufficient sample.
3. Wait for missing or immature guardrails.
4. Do not scale after guardrail harm.
5. Do not scale with negative contribution margin.
6. Wait when the commercial effect cannot be established from complete costs.
7. Request bounded human review only for valid randomized or quasi-experimental evidence with complete economics.
8. Otherwise replicate.

An early conversion lift cannot override retention collapse, refunds, or negative contribution margin.
No decision returned by v0 can execute an action.

## Lesson boundary

The only supported ladder is:

```text
OBSERVATION
→ LOCAL_LESSON_CANDIDATE
→ REVIEWED_LOCAL_LESSON
→ REPLICATED_LOCAL_LESSON
```

Every lesson retains `tenant_id`, `business_id`, applicable conditions, excluded conditions, experiment
IDs, and analysis IDs. Reviewed states require a human reviewer. Persistence records that reviewer only
in an erasable foreign-key transition column, never as a caller-supplied or projected JSON field.
Replication requires at least two
distinct, immutable, hash-valid local experiment and analysis records with comparable lesson scope.
The evidence must predate promotion and carry the same causal classification. Arbitrary IDs are not
replication evidence. Industry and global states are not part of the enum and are rejected.

## Public pure functions

| Function                 | Responsibility                                                                             |
| ------------------------ | ------------------------------------------------------------------------------------------ |
| `createExperiment`       | Validate, hash, and freeze a complete definition at `DRAFT`.                               |
| `transitionExperiment`   | Validate one lifecycle edge and its linked records, then return a frozen projection.       |
| `submitExperimentResult` | Validate scope, pins, metrics, early stopping, and uniqueness; hash and freeze the result. |
| `analyzeExperiment`      | Derive conservative causal status, economics, lesson observation, and advisory decision.   |
| `promoteLessonCandidate` | Enforce the sequential local-only lesson ladder.                                           |

## Deferred work

- local or hosted PostgreSQL execution of the source-complete persistence candidate;
- an authenticated application adapter over the narrow persistence RPCs;
- authenticated API/browser verification of ownership and reviewer authority;
- Measurement snapshot lookup instead of caller-supplied offline references;
- Growth Diagnostician v0 typed reference reconciliation;
- duplicate-result enforcement across concurrent processes;
- statistical estimation services;
- campaign execution, monitoring, optimization, and action adapters;
- industry or global learning.

## Persistence candidate boundary

Migration `20260830230000_experiment_ledger_persistence.sql` supplies a source-complete PostgreSQL
candidate for this contract. It uses the existing `business_memberships` role model, RLS reads,
actor-bound write RPCs, immutable evidence tables, serialized state projections, and append-only
transition histories. `record_experiment_ledger_result_and_analysis` records the final result,
conservative analysis, and optional scoped observation in one transaction.

This is not deployment evidence. The migration and pgTAP source must execute against the intended
PostgreSQL migration chain before database behavior is called verified. The database preserves
caller-supplied offline SHA-256 contract hashes, checks their format, and compares immutable JSON
payloads and pins exactly on retries. It independently hashes database-owned retry/projection payloads,
but it does not recompute or claim cryptographic verification of the TypeScript canonical JSON hashes
inside PostgreSQL. The create RPC independently rejects malformed safety-bearing definition fields,
including invalid randomized/quasi designs, allocations, exposure, budgets, metric pins, guardrails,
stop conditions, analysis plans, and action/spend authority. The same fail-closed check runs before
causal classification. Strict database validators also mirror the allowed keys and nested shapes for
transition evidence, results, analyses, and initial lessons, rejecting caller identity and authority
extras rather than relying on the server-side schema. Every write RPC locks and revalidates the active
business before locking its experiment or lesson, so archive updates serialize with Ledger writes.
