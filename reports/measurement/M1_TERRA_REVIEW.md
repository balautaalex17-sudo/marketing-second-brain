# Measurement M1 TERRA Review

> **Historical pre-staging review.** This source-candidate verdict predates M1's later authorized
> nonproduction staging verification and is retained as review history, not current release state.
> See the [current release state](../../docs/release/CURRENT_RELEASE_STATE.md).

## Final verdict

`SHIP_M1_SOURCE_CANDIDATE`

Status remains `DATABASE_SOURCE_CANDIDATE_NOT_DEPLOYED`. This verdict approves the repaired source
candidate for the required post-Track-A integration gate; it is not a production-readiness or
deployment approval.

## Ten-question review

1. **PASS:** only owner/admin commit can canonicalize staged records.
2. **PASS:** RLS, composite tenant/business foreign keys, and same-business link validation isolate
   every business.
3. **PASS_WITH_BLOCKER:** same-source replay is idempotent; ambiguous cross-source equivalence
   remains a documented MEDIUM reconciliation boundary and is never auto-merged.
4. **PASS:** missing contribution-margin definitions block margin analysis, unit economics, and
   growth diagnosis.
5. **PASS:** attribution remains non-causal and requires a same-business observed outcome.
6. **PASS:** governed definition supersession and quality drift checks block false comparison.
7. **PASS:** overlapping cross-version identity conflicts block identity-dependent uses and unit
   economics.
8. **PASS:** snapshot updates and deletes are prohibited.
9. **PASS:** the implementation remains a bounded persistence/manual-import foundation.
10. **PASS_WITH_BLOCKER:** the source is suitable for post-Track-A rebase and full rerun; staged
    deployment is a later action after those gates.

## Initial findings and correction verification

TERRA initially returned `FIX_FIRST` for two HIGH and three MEDIUM findings. Parent reproduction
confirmed and corrected the missing contribution-margin definition gate, cross-version identity
conflict handling, required event fields, and durable import replay counts. Hosted rollback pgTAP
then passed 93/93, and the same reviewer verified those four defects closed.

Cross-source semantic duplicates remain MEDIUM by design. Provider and source identity are required
deduplication scope, and automatically merging records across sources would invent equivalence
without trusted reconciliation. No CRITICAL or HIGH source finding remains.
