# Lane A quality dashboard

| Measure | Current | Target | State |
| --- | ---: | ---: | --- |
| Unique qualified official sources | 272 | 150–220 practical ceiling | DOCUMENTED_EVIDENCE_EXCEPTION |
| Source-supported mechanics/policy claims | 465 | 300–450 practical ceiling | DOCUMENTED_EVIDENCE_EXCEPTION |
| Qualifications/limitations | 462 | Complete for accepted claims | PASS |
| Completed challenge records | 222 | 15+ | PASS |
| Candidate playbooks | 13 | 8–12 practical ceiling | DOCUMENTED_SCOPE_EXCEPTION |
| Anti-playbooks | 15 | 10–15 | PASS |
| A13 held-out scenario variants | 104 | At least 80 in A13 task | PASS |
| A13 exact-ID/provenance retrieval tests | 26 | At least 25 in A13 task | PASS |
| Rights classification | 100% | 100% | PASS |
| Exact-locator coverage | 100% | 100% | PASS |
| Unsupported approved claims | 0 | 0 | PASS |
| Approved claims | 0 | Human approval required | PENDING_HUMAN_REVIEW |
| Local deterministic A13 runs | 2/2 | 2/2 | PASS |
| Live retrieval precision@10 | N/A | ≥80% | BLOCKED_NO_AUTHORIZED_IMPORT |
| Critical-claim recall | N/A | ≥90% | BLOCKED_NO_AUTHORIZED_IMPORT |
| Citation correctness | N/A | 100% | BLOCKED_NO_AUTHORIZED_IMPORT |
| Cross-tenant leakage | N/A | 0 | BLOCKED_LOCAL_DATABASE |

Targets are release gates, not permission to add weak sources or invent evaluation scores.

Repository verification: all direct A0–A13 validators passed; frozen v0.1 validation, docs, format, lint, TypeScript, and production build passed. The final full Vitest run reached 361/362 before one stale A10 count assertion failed; after correcting `92` to the deduplicated `91`, focused A10 passed 25/25 and the dependent A8–A13 suite passed 113/113. `npm test` was not run a third time because the repository rule requires stopping after two failures of the same command.
