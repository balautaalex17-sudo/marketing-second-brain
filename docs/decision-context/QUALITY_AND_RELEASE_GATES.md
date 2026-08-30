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
  read-only adapter behavior, unchanged migration count, and absent diagnosis/action paths.

The live M1 database suite remains owned by Track A. This branch must not merge until Track A
confirms the staging schema and regenerated Supabase TypeScript types. The bridge intentionally
uses an isolated read-client port until those generated M1 table types are present on the target
branch.

## Explicit release blockers

- Track A staging schema confirmation is required.
- Track A regenerated database types are required.
- Track A must expose or confirm a read-only PostgreSQL exact-row-hash boundary; JavaScript
  reserialization is intentionally rejected because it cannot preserve every JSONB/numeric byte.
- Live authenticated staging execution of the exact read path is required after those types land.
- The deployment caller must provide a Candidate.6-compatible Product context reader that performs
  no route-ticket registration or other write. The current Candidate.6 server loader is not used by
  this bridge because it performs a metadata write.
- Growth Diagnostician remains out of scope and must be built in a later branch.
- Action authority remains disabled.
