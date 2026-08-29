# Measurement M0

## Status

Measurement M0 is implemented as an isolated offline contract package. It defines trustworthy
observation semantics without adding PostgreSQL migrations, live connectors, production data,
diagnosis, experiment execution, lesson promotion, or marketing actions.

The implementation lives in `../lib/measurement/` and is verified by
`../tests/unit/measurement-m0.test.ts`.

## Core concepts

- **Canonical record:** the accepted business observation that downstream systems may reference.
- **Append-only:** accepted history is not edited; corrections create linked new records.
- **Quality gate:** a deterministic rule that blocks only the analyses affected by unreliable data.
- **Watermark:** a source-specific statement describing how far event and receipt time are complete.
- **Immutable snapshot:** a SHA-256-pinned envelope of exact records, definitions, identity state,
  watermarks, quality decisions, and replacement lineage.

## Architecture

```text
Manual JSON/CSV-shaped input
        ↓
Transient mutable staging and row validation
        ↓
Canonical behavioral events
        +
Canonical financial entries
        ↓
Versioned identity, metric definitions, and attribution claims
        ↓
Deterministic affected-use quality gates
        ↓
Immutable Measurement Snapshot
```

Behavioral events and financial entries remain separate. A purchase event does not itself prove
revenue, a refund never deletes the original payment, contribution margin is derived from versioned
revenue and included-cost definitions, and missing costs are never treated as zero.

## Contract package

| File | Responsibility |
| --- | --- |
| `contracts.ts` | Provider-neutral schemas for events, finance, identities, definitions, attribution, watermarks, coverage, adapters, and bundles. |
| `manual-adapter.ts` | Row-isolated JSON and quoted-CSV staging adapters. Invalid rows remain rejected instead of becoming canonical. |
| `quality.ts` | Deterministic duplicate, ownership, correction, identity, definition, currency, cost-coverage, attribution, and late-data gates. |
| `snapshot.ts` | Canonical JSON, SHA-256 hashing, immutable snapshot construction, revision lineage, and integrity verification. |
| `fixtures.ts` | Synthetic valid and adversarial bundles for retries, duplicates, conflicts, drift, late corrections, refunds, tenant leakage, and incomplete costs. |

## Quality behavior

Quality is evaluated per downstream use. For example:

- incomplete included-cost coverage blocks contribution-margin analysis but may leave verified
  revenue analysis eligible;
- conflicting identity resolution blocks retention and person-level analysis without erasing
  independently verified revenue;
- late records are accepted through a new snapshot revision and marked partially comparable;
- unresolved duplicates, cross-tenant records, unlinked refunds, definition drift, and attribution
  without an observed outcome fail closed.

Attribution is a separate derived claim linked to an observed outcome. Multiple model, window, and
version claims may coexist, but none replaces the outcome or claims causal incrementality.

## M0 boundary

M0 proves deterministic contract behavior only. It does not prove:

- PostgreSQL, transaction, RLS, or append-only database enforcement;
- live provider retry, drift, latency, reconciliation, or source-health behavior;
- business-specific activation, retention, margin-component, or quality-threshold values;
- causal effects, bottleneck diagnosis, experiment validity, or action safety.

Those require separately approved persistence and empirical connector milestones.

## Verification

```text
npm test -- tests/unit/measurement-m0.test.ts
npm run typecheck
npm run lint
```
