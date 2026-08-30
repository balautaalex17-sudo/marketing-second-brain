# Decision Evidence Bundle v0

## Status

`decision-evidence-bundle.v0.1` is a read-only, fail-closed bridge between Private Product Brain
`v0.1.1-candidate.6` and Measurement M1. It constructs evidence for a later decision module. It
does not identify a bottleneck, create a diagnosis, recommend an action, execute an action, add a
connector, or write conclusions into Product, Measurement, Professional, or Experiment memory.

The implementation is under `lib/decision-context/v0/`. The runtime adapter reads existing M1
tables and requires two read-only server dependencies: a Candidate.6-compatible
Product/Professional reader and a PostgreSQL-side exact-record-hash reader. It adds no migration.

## Input

```ts
{
  businessId: string;
  task: string;
  query: string;
  requestedUses: RequestedUse[];
  measurementSnapshotId?: string | null;
  structuredSignals?: Record<string, unknown>;
}
```

`measurementSnapshotId` selects one exact immutable M1 snapshot. Omitting it produces an explicit
`NEEDS_MEASUREMENT` decision for every requested use. Supplying an unknown or unauthorized ID fails
closed; it does not fall back to a latest snapshot.

## Server flow

```text
authenticated actor
→ business access through existing RLS
→ Candidate.6 Product/Professional context
→ exact M1 snapshot
→ tenant and business equality
→ SHA-256 snapshot-body verification
→ normalized manifest verification
→ SHA-256 verification of every pinned source row
→ complete predecessor-lineage verification
→ pinned definitions, quality, watermarks, coverage, and observations
→ requested-use quality decisions
→ immutable decision-evidence bundle
```

The bridge exposes only database `select` operations. It deliberately does not import the current
Candidate.6 server loader because that loader registers a route ticket with a metadata write. A
caller must supply a Candidate.6-compatible reader whose implementation is itself read-only. The
exact-hash reader must compute `sha256(to_jsonb(row)::text)` inside PostgreSQL and return one hash
for every normalized manifest record. Decoded JavaScript data is never accepted as proof because
JSON decoding can erase numeric precision and lexical form. Missing, duplicated, or mismatched
hash proof rejects the snapshot. Candidate.6 remains the Product and Professional authority. M1
remains the Measurement authority.

## Output

The bundle contains:

- top-level version, tenant, business, read-only state, and disabled capabilities;
- Product context hashes, verified facts, hypotheses, unknowns, directives, and typed conflicts;
- exact Measurement snapshot identity, window, compact metric evidence, pinned definition
  versions, source watermarks, financial coverage, the pinned quality assessment, and per-request
  allowed or blocked uses, plus attribution claims marked by whether their observed outcome is
  present in the exact snapshot;
- Professional release and route hashes, priors, qualifications, and contradictions;
- sorted included record IDs, deterministic omission audit, construction time, and bundle hash.

The bundle is recursively frozen in memory. `bundle_hash` is SHA-256 over the canonical complete
payload except the hash field itself. Therefore identical payloads produce the same hash. Product
context, Product memory, Measurement snapshot, quality, routing, provenance, or construction-time
changes produce a different bundle identity.

## Measurement evidence

M1 does not persist a general derived-metric-results table. The bridge therefore does not invent
retention, LTV, CAC, contribution-margin, causal, or diagnostic values. It emits pinned metric
definition versions plus compact observations. It may compute only direct observed aggregates:

- counts for activation, qualified-lead, or purchase events;
- signed minor-unit totals for same-currency revenue or cost entries.

Refunds, credits, and chargebacks remain linked observations and subtract from a direct financial
aggregate. Attribution claims remain separate and never replace an observed outcome. Attribution
reporting is blocked when a pinned claim's outcome is not itself pinned in the selected snapshot.

## Precedence and conflicts

The operational precedence is:

```text
verified first-party business evidence
> business hypotheses
> Professional priors
```

Measurement observations do not override a Product fact merely because both are recent. The bridge
compares Product and Measurement values only when their explicit metric keys match. Professional
knowledge cannot change a measured value or a private fact.

The bridge surfaces, without reconciliation:

- `BUSINESS_EVIDENCE_CONFLICT`;
- `MEASUREMENT_SOURCE_CONFLICT`;
- `DEFINITION_CONFLICT`;
- `PRODUCT_MEASUREMENT_CONFLICT`;
- `PROFESSIONAL_PRIOR_CONFLICT`.

Every normalized conflict has stable record IDs, a deterministic conflict ID, a summary, and the
governing local-evidence precedence.

## Token policy

Mandatory evidence is retained first:

- Product directives;
- blocking Product unknowns;
- critical Product conflicts;
- exact Measurement snapshot identity;
- requested-use Measurement blockers;
- relevant metric evidence;
- relevant Professional contradictions.

Candidate.6 already applies its deterministic Product token ceiling. The bridge caps repeated
Measurement observations per metric and records every compacted or irrelevant optional record in
the sorted omission audit. Optional material is omitted before mandatory blockers.

## Capability boundary

Every bundle fixes these values:

```text
read_only: true
immutable: true
diagnosis_added: false
actions_enabled: false
```

No code in this module writes to Product Brain, Measurement, Professional Brain, Experiment
Ledger, audit memory, an external provider, or a campaign system.
