# Marketing Core v0.1 Release Record

## Recorded state

| Field | Value |
| --- | --- |
| Core | Marketing Core v0.1 Candidate |
| Version | `0.1.0-candidate.1` |
| State | `CANDIDATE` |
| Frozen at | 2026-08-21T12:00:00.000Z |
| Content hash | `de7919ec61eff4cff6e1e0b9e27299d491bf79ad4fa00ec2f91ab904f15fba03` |
| Manifest | [core_release.json](../data/marketing-core-v0.1/core_release.json) |

The hash covers the exact 18 canonical JSONL and JSON artifacts, including first-party data requirements and evaluation results. `core_release.json` is excluded from its own hash only to avoid a self-reference cycle; CSV files are deterministic convenience exports of canonical JSONL records.

The bundle has 63 source-supported source-description claims and 63 `UNVERIFIED` model-derived procedural hypotheses. All 126 evidence rows have exact locators, but the 63 context-only title/heading links are not procedure support. It has 22 unsourced model-derived candidate qualifications and zero sourced qualifications.

## Explicit blockers

- No qualified external expert review is recorded.
- No human rights or legal review is recorded.
- No release-owner approval is recorded.
- Generic-versus-structured baseline evaluation is not executed.
- Live Context Builder/database retrieval is not executed because the development database is empty and import is not authorized.
- High-impact challenge queue coverage is 100%, but completed traceable challenge-search coverage is 0%.
- All ten cases preserve incomplete public evidence and are not transferable effectiveness proof.
- The candidate procedures, playbooks, retrieval expectations, and qualifications need substantive sourcing and qualified human review before any operational use.

The state must remain `CANDIDATE` until all blockers are resolved against the same or a newly frozen manifest. A later approval must not silently change records under this hash.

## Rollback

The current safe rollback target is the empty Phase 2 production knowledge tables: do not import this candidate. If a future approved import occurs, archive or remove that imported release by its manifest version under an authorized rollback procedure. Never delete unrelated tenant knowledge to roll back a shared core release.
