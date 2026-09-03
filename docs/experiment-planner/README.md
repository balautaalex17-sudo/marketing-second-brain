# Experiment Planner v0

## Status

Experiment Planner v0 is a deterministic, advisory-only source candidate. It converts one intact
Decision Evidence bundle, its reconciled Growth Diagnosis, and explicitly governed experiment
candidate blueprints into either:

- one immutable `DRAFT_READY_FOR_REVIEW` plan whose nested definition parses under Experiment
  Ledger `experiment-ledger.v0.1`; or
- one immutable `BLOCKED` result with typed reasons and no Ledger draft.

The implementation lives in `../../lib/experiment-planner/v0/`. It has no database, model,
provider, publishing, campaign, spending, or lesson-promotion port. Every result fixes action,
spend, publish, campaign-change, and lesson-promotion authority to `false`.

## Inputs

The strict planner-owned input contains:

- the exact read-only `DecisionEvidenceBundle`;
- the reconciled `DecisionEvidenceGrowthDiagnosis`;
- zero to fifty strict governed candidate blueprints;
- an explicit planning timestamp;
- explicit maximum ages for Decision Context and governed Professional knowledge. The read-only
  closed-loop entry point fixes these at server-owned ceilings.

Each blueprint must already declare a falsifiable hypothesis, primary metric, guardrails, variants,
audience, assignment, exposure bounds, minimum runtime and sample, budget caps, stop conditions,
failure criteria, rollback criteria, analysis plan, knowledge support, and required human reviews.
The planner does not fill any missing field with model output or a global default.

Professional evidence without a valid freshness timestamp, including future-dated evidence, fails
closed. Planner v2 additionally requires its review hypothesis, diagnosed bottleneck, evidence IDs,
metric keys, invalidation rules, and stopping rules to match the authoritative candidate and
Diagnosis. `PASS`, `MATURE`, `COMPLETE`, and `ALIGNED` review labels are accepted only when the
Decision Evidence bundle supports them.

Free-form hypothesis or intervention synthesis is intentionally out of scope. V0 performs
evidence-bound instantiation: it validates and ranks supplied blueprints, copies exact authority
pins, and emits the selected blueprint as a Ledger-compatible draft. A later synthesis module would
need its own semantic-evidence evaluation, adversarial tests, model boundary, and approval gate.

## Deterministic flow

```text
verify Decision Context hash and disabled capabilities
→ verify diagnosis hash, scope, pins, and advisory-only capability
→ require an exact Measurement snapshot and EXPERIMENT_ANALYSIS eligibility
→ apply context and governed-knowledge freshness policies
→ reject unresolved or contradictory provenance
→ require exact diagnosed experiment type and complete field-level support for every emitted field
→ require exact pinned metric-definition versions and quality assessments
→ parse each candidate through the Experiment Ledger definition schema
→ rank eligible candidates by declared information gain, reversibility, risk, and effort
→ prefer the smaller budget, exposure, and runtime when safety scores differ only by size
→ block indistinguishable top candidates instead of choosing by ID
→ hash and deeply freeze the plan
```

Blueprint candidate IDs are used only for stable ordering. They never resolve a substantive tie.
Reordering blueprint input produces the same selected plan and hash.

Planner v2 ranks ordinal information, commercial value, confidence, and cost bands. Lower cost is a
bounded preference, not a learned outcome prediction or fake monetary precision.

## Ledger boundary

The ready plan contains a complete Ledger definition in `ledger_draft`. The planner derives the
experiment UUID and copies exact Product, Measurement, Professional, route, diagnosis, metric, and
quality pins. It sets the Ledger state only indirectly: passing the draft to `createExperiment`
creates an immutable `DRAFT` record.

Ledger compatibility is not approval. The draft retains `OFFLINE_CONTRACT_ONLY`,
`action_authorized: false`, and `spend_authorized: false`. A separate reviewed authority path would
still be required to approve, schedule, or execute it.

## Verification

```text
npx vitest run --configLoader runner tests/experiment-planner
npm run typecheck
npm run lint
```

The v0/v1/closed-loop focused suite now passes 20 authored tests. Planner v1 additionally passes a
50-scenario synthetic selection/blocking benchmark with zero authority leakage. See
[Planner v1](V1.md) and [Evaluation](EVALUATION.md) for coverage and limitations.
