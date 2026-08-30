# Decision Evidence Bundle v0

## Status

`decision-evidence-bundle.v0.1` is a read-only, fail-closed bridge between Private Product Brain
`v0.1.1-candidate.6` and Measurement M1. It constructs evidence for a later decision module. It
does not identify a bottleneck, create a diagnosis, recommend an action, execute an action, add a
connector, or write conclusions into Product, Measurement, Professional, or Experiment memory.

The implementation is under `lib/decision-context/v0/`. Its default server entry point now owns
concrete, read-only Product, Measurement, and Professional readers. Tests may replace only the
request-scoped transport and clock. Production callers do not inject Product evidence or source
hashes. One forward migration adds the bounded authenticated PostgreSQL exact-hash reader; it does
not add a table, mutation path, diagnosis, or action authority.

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
authenticated actor verified by the server
→ business access through existing RLS
→ tenant membership and business membership
→ Candidate.6-compatible Product/Professional context assembled from authenticated selects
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

The Product/Professional reader issues authenticated `select` queries through RLS and requires the
server-derived actor to have both tenant and business membership. It constructs the canonical route
plan in memory and deliberately does not import the current Candidate.6 server loader because that
loader registers a route ticket with a metadata write. The reader preserves Candidate.6 Product
context and memory snapshot hashes, the selected Professional release hash, its frozen
`contract_hash` as `evidence_hash`, and the canonical route-plan hash.

The Measurement exact-hash reader calls only the read-only
`load_measurement_snapshot_record_hashes` PostgreSQL boundary. That function must derive
`auth.uid()`, verify tenant and business membership, reject duplicate or caller-enriched requests,
compute `sha256(to_jsonb(row)::text)`, and return one hash for every requested normalized manifest
record. For `FINANCIAL_ENTRY`, it also returns PostgreSQL's `numeric(38,0)` `amount_minor` as text;
direct aggregates use this exact text instead of a PostgREST-decoded JavaScript number. Each call
is capped at 200 records and the adapter chunks larger manifests. Decoded JavaScript data is never
accepted as proof because JSON decoding can erase numeric precision and lexical form. Missing,
duplicated, inaccessible, or mismatched hash proof rejects the snapshot. Candidate.6 remains the
Product and Professional authority. M1 remains the Measurement authority.

## Output

The bundle contains:

- top-level version, tenant, business, read-only state, and disabled capabilities;
- Product context hashes, verified facts, hypotheses, unknowns, directives, and typed conflicts;
- exact Measurement snapshot identity, window, compact metric evidence, pinned definition
  versions, source watermarks, financial coverage, the pinned quality assessment, and per-request
  allowed or blocked uses, plus attribution claims marked by whether their observed outcome is
  present in the exact snapshot;
- Professional release, frozen evidence, and route hashes, plus priors, qualifications, and
  contradictions;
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
governing local-evidence precedence. A `BUSINESS_EVIDENCE_CONFLICT` is emitted only when at least
two distinct underlying evidence-side IDs remain after envelope record and conflict IDs are
removed.

Stale Product facts and Professional claims that fail review, rights, evidence, or route gates are
recorded in the omission audit. Inaccessible Professional source rows fail closed instead of being
silently omitted. Tracking failures, incomplete economics, and incompatible definitions become
typed Measurement blocking reasons for the uses they affect.

Professional claim lanes must all belong to the current canonical route plan. A contradiction is
emitted only when both endpoints pass the same release, review, freshness, evidence, rights, and
route gates; unresolved relationships never become final bundle contradictions.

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
