# Experiment Planner v0 Contract

## Ready output

`DRAFT_READY_FOR_REVIEW` is an evidence-bound instantiation of one supplied governed candidate
blueprint. It includes:

- deterministic plan ID and SHA-256 plan hash;
- tenant and business scope;
- selected candidate ID;
- falsifiable hypothesis and mechanism;
- one primary metric and one or more downstream guardrails;
- exact variants and audience;
- minimum runtime and sample thresholds;
- failure and human-controlled rollback criteria tied to pre-registered stop conditions;
- record-level knowledge provenance and canonical record hashes;
- Decision Context, diagnosis, Product, Measurement, Professional, and route hashes;
- required approval names;
- one strict Experiment Ledger definition;
- fixed advisory-only and no-authority literals.

Knowledge support must cover `HYPOTHESIS`, `MECHANISM`, `DESIGN`, `PRIMARY_METRIC`, `AUDIENCE`,
`VARIANTS`, `GUARDRAILS`, `RUNTIME_THRESHOLD`, `SAMPLE_THRESHOLD`, `BUDGET_CAPS`,
`FAILURE_CRITERIA`, `ROLLBACK_CRITERIA`, and `REQUIRED_APPROVALS`. Every support record must be
present in the exact bundle and in an eligible Product or Professional partition. The diagnosis ID
must appear in the hypothesis rationale.

The support map proves that each emitted field has an explicit, hash-pinned source declaration. V0
does not claim to prove semantic entailment between prose and source. Free-form hypothesis,
intervention, variant, or threshold synthesis is intentionally outside this contract and remains a
release blocker for any future autonomous planner claim.

## Blocked output

A blocked output contains no hypothesis, metric, variant, audience, criteria, approval, knowledge
projection, or Ledger draft. It retains available source hashes and one or more typed reasons:

```text
DECISION_CONTEXT_INTEGRITY_FAILED
DIAGNOSIS_INTEGRITY_FAILED
SCOPE_OR_PIN_MISMATCH
DIAGNOSIS_BLOCKED
NEEDS_MEASUREMENT
EXPERIMENT_USE_BLOCKED
CONTEXT_STALE
KNOWLEDGE_STALE
EVIDENCE_CONTRADICTION
NO_ELIGIBLE_CANDIDATE
UNSUPPORTED_CANDIDATE
DIAGNOSIS_TYPE_MISMATCH
METRIC_DEFINITION_UNPINNED
QUALITY_ASSESSMENT_MISSING
PROFESSIONAL_ROUTE_UNPINNED
SCHEDULE_INVALID
LEDGER_COMPATIBILITY_FAILED
AMBIGUOUS_CANDIDATES
```

Malformed planner-owned input is different from insufficient evidence. Unknown fields, invalid
types, illegal authority values, or incomplete safety structures fail Zod validation and produce no
plan. Valid input that cannot support a safe draft returns `BLOCKED`.

## Selection policy

Blueprints first pass every integrity, authority, freshness, provenance, diagnosis, Measurement,
schedule, and Ledger gate. Eligible blueprints then receive fixed integer points:

| Factor | Preferred value |
| --- | --- |
| Expected information gain | High |
| Reversibility | High |
| Risk | Low |
| Estimated effort | Low |

If those points tie, lower declared budget, lower maximum exposure, and shorter runtime are preferred
in that order. If the complete tuple still ties, the planner returns `AMBIGUOUS_CANDIDATES`. The
planner does not claim that this authored policy is empirically optimal.

## Safety invariants

- Input evidence must remain in one tenant and business.
- Diagnosis pins must exactly match Decision Context pins.
- The selected snapshot must allow `EXPERIMENT_ANALYSIS`.
- Every primary and guardrail metric must use its pinned definition version.
- Every ready candidate must parse under the exact Experiment Ledger schema.
- No output may authorize an action, spend, publication, campaign change, or lesson promotion.
- A planner result cannot transition the Ledger, submit a result, analyze an outcome, or promote a
  lesson.
