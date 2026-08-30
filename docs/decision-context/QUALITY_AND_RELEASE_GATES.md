# Decision Context Quality and Release Gates

## Per-use quality rules

The bridge begins with the exact M1 `use_eligibility` decision. Missing eligibility is blocked as
`USE_NOT_ASSESSED`; `REVIEW_REQUIRED` is not treated as automatic permission. The bridge then adds
defense-in-depth rules without weakening M1:

| Evidence condition                       | Blocked use                                                                                     | Preserved use                                    |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Broken tracking/source health            | Affected funnel, activation, retention, attribution, experiment, comparison, and diagnosis uses | An independently eligible unaffected use         |
| Incomplete included-cost coverage        | Contribution margin and unit economics                                                          | Aggregate revenue when M1 leaves it eligible     |
| Identity conflict or unresolved identity | Retention and LTV                                                                               | Aggregate revenue                                |
| Incomplete cohort window                 | Retention                                                                                       | Mature unrelated outcomes                        |
| Definition change or drift               | Period comparison                                                                               | Same-definition non-comparison use when eligible |
| Attribution without pinned outcome       | Attribution reporting; claim is never promoted to outcome evidence                              | Independently observed outcomes                  |
| No selected snapshot                     | Every requested use receives `NEEDS_MEASUREMENT`                                                | Product and Professional context remain explicit |

Persisted M1 issue scopes remain authoritative. The bridge never turns a blocked or review-required
M1 use into an allowed use.

## Integrity gates

Before Measurement evidence enters a bundle, the bridge verifies:

1. snapshot tenant equals the authorized Product tenant;
2. snapshot business equals the requested Product business;
3. quality assessment ID, scope, window, and comparability match the snapshot;
4. the SHA-256 snapshot hash matches the exact PostgreSQL `jsonb::text` payload used by M1;
5. normalized snapshot records exactly match every pinned reference, version, hash, and order;
6. revision 1 has no predecessor;
7. later revisions have one complete, same-window, same-business, decrementing predecessor chain;
8. lineage contains no missing node, cross-scope node, or cycle;
9. every current pinned source record is readable through the authenticated business scope;
10. a required read-only PostgreSQL boundary computes `sha256(to_jsonb(row)::text)` for every
    pinned source row and quality assessment, and every result equals its manifest `record_hash`;
11. every attribution claim truthfully reports whether its outcome is in the exact snapshot.

Any failure rejects the Measurement context. The bridge never switches to another revision or a
latest snapshot.

## Verification suites

Focused tests live under `tests/decision-context/`:

- unit tests cover per-use gates, precedence, conflicts, deterministic hashes, deterministic
  omissions, mandatory evidence, and disabled capabilities;
- integration tests cover authority order, same-business success, wrong-business and cross-tenant
  denial, tampered hashes, exact-snapshot absence, complete lineage, incomplete lineage, and access
  denial;
- database contract tests cover existing M1 RLS, append-only snapshots, normalized manifests,
  read-only adapter behavior, the exact-hash migration, and absent diagnosis/action paths;
- adapter tests cover concrete Product/Professional authenticated selects, dual membership,
  inaccessible Professional sources, frozen evidence-hash preservation, and the exact Measurement
  hash RPC contract;
- `009_decision_context_exact_measurement_hashes.test.sql` covers authenticated same-business
  reads, exact PostgreSQL hashes and large financial text values, same-tenant and cross-tenant
  denial, dual-membership enforcement, malformed requests, and cross-scope records.

Live database verification remains separate from static adapter mocks and migration-source pgTAP.
This branch does not claim a live pass until the migration is applied to the target schema and an
authenticated staging run proves the complete same-business path. The checked-in TypeScript
declaration mirrors the intended RPC signature so the adapter is compile-checked, but authoritative
live type regeneration is still pending because this worktree has no database runtime.

## Explicit release blockers

- Apply `20260830210000_decision_context_exact_measurement_hashes.sql` to an authorized
  nonproduction target and regenerate Supabase types from that live schema. Until it is deployed,
  the concrete adapter rejects the missing RPC; it does not fall back to JavaScript
  reserialization.
- Run the new pgTAP suite on PostgreSQL, then execute a live authenticated same-business read.
  Cross-business, missing-membership, inaccessible-evidence, and tampered-hash paths must remain
  denied.
- The current Candidate.6 server loader remains excluded because it performs route-ticket metadata
  writes. Decision Context instead uses its concrete select-only repository and canonical in-memory
  composer.
- Growth Diagnostician remains out of scope and must be built in a later branch.
- Action authority remains disabled.
