# Measurement M1 Quality and Snapshots

## Per-use quality

M1 persists deterministic quality issues and use eligibility rather than one global quality flag.
The database evaluates canonical records, approved definitions, identity state, source watermarks,
financial coverage, duplicates, currency provenance, definition drift, and late arrival. Separate
constraints validate canonical lineage and attribution targets before those records can exist.

Examples:

- complete revenue plus incomplete required costs leaves revenue analysis eligible and blocks
  contribution-margin or unit-economics use;
- conflicting identity links block retention and customer-level LTV without erasing revenue;
- unresolved identities block person-level uses while preserving aggregate observations;
- missing contribution-margin definitions block margin analysis and unit economics instead of
  defaulting them eligible;
- incomplete retention observation windows block retention without becoming false zero retention;
- unhealthy sources and out-of-order records remain explicit quality evidence;
- definition drift blocks period comparison;
- a late record is accepted, marks the affected comparison partial/review-required, and requires a
  later snapshot revision;
- attribution without an observed same-business outcome is rejected.

## Deterministic snapshots

A snapshot orders and pins:

- behavioral-event IDs and content hashes;
- financial-entry IDs and content hashes;
- event, metric, and identity definition IDs/versions;
- identity-link IDs and state hash;
- attribution claims;
- source-watermark IDs/hash;
- financial-coverage IDs/hash;
- quality-assessment ID/hash;
- the exact business window and replacement lineage.

The same pinned membership is also stored as immutable normalized snapshot-record rows with a
record kind, source ID, optional definition version, stable order, and SHA-256 hash. This supports
audits and joins without treating the normalized rows as a second snapshot authority.

PostgreSQL serializes the ordered payload and computes SHA-256. Repeating creation with identical
canonical inputs and fixed snapshot metadata returns the same immutable revision. A changed window,
effective time, revision, predecessor, canonical reference set, or quality input produces a new
snapshot payload and hash.

Snapshots cannot be updated or deleted. Corrected or late records create a new revision that points
to a predecessor for the same business and exact window. A different window starts its own revision
sequence. No diagnostic conclusion, recommendation, experiment lesson, or action is stored in a
Measurement snapshot.
