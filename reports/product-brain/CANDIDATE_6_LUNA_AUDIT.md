# Candidate.6 Luna audit

## Scope

- Luna 1 attacked database authority, freshness, membership, fact promotion, routing, and concurrency.
- Luna 2 attacked supersession, failed/cancelled work, leases, resume, request identity, provenance, and Professional relationships.
- Both audits were read-only. The parent reproduced and implemented every accepted change.

## Confirmed findings and parent disposition

1. Relationship composition erased `SUPERSEDES` in the qualification lane. Fixed by preserving the stored relationship type and testing both selected endpoints.
2. Fact promotion ignored source-rights expiry. Fixed in the database resolver with an expired-rights denial regression.
3. Claim replay could downgrade a terminal run after requester access revocation. Fixed by returning terminal history before nonterminal cleanup.
4. Overlapping changed-page runs could leave two different hashes current. Fixed by business-serialized successful-finish reconciliation.
5. Supersession tried to update append-only evidence. Fixed by preserving immutable evidence and denying reuse through stale candidate/item lineage.
6. Fact confirmation and finish used inconsistent lock order, and membership removal could race promotion. Fixed by locking business before evidence/run lineage.
7. Archived or expired sources could be reused. Fixed by selecting only active rights-eligible sources.
8. Concurrent first-use checkpoints could create duplicate website sources and versions. Fixed by business-before-run lease serialization around source lookup/creation.
9. A live foreign lease returned successful `SKIPPED`, which could strand a crashed run. Fixed with retry-after-lease-expiry behavior and a unit regression.
10. Website cancellation could mutate a non-website ingestion run. Fixed with a source-kind boundary and pgTAP regression.

## Rejected finding

Parser-only reprocessing with identical URL/content was proposed for supersession. Rejected because the brief explicitly preserves identical-content items. The changed parser instead creates distinct processing provenance, and pgTAP records that behavior.

## Result

The auditors' final snapshots reported one HIGH each plus one MEDIUM. The parent reproduced and fixed all three after those snapshots. Focused Product Brain tests pass in the resulting tree. Live PostgreSQL concurrency execution remains blocked by unavailable Docker and is retained as a staged verification gate.
