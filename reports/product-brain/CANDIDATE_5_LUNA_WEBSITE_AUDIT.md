# Candidate.5 Luna Website Audit

```yaml
auditor: fresh_luna_website_durability_rights
audited_commit: b3c2fad10cf99aa4294bf98ff5938d5a65eebb7b
mode: read_only_adversarial
status: FINDINGS_FIXED
confirmed:
  - PB-C5-012
  - PB-C5-013
  - PB-C5-014
local_database: BLOCKED_DOCKER_UNAVAILABLE
hosted_verification: ROLLBACK_ONLY
```

The audit reproduced unsafe cross-run sharing of mutable ingestion items,
inheritance of permissive rights from an arbitrary same-URL source, and
duplicate extraction after a homepage redirect. Parent inspection reproduced
the two HIGH paths and accepted the MEDIUM redirect fixture.

Candidate.5 now gives every run its own staging item, uses only a dedicated
`OTHER`/`REFERENCE_ONLY` unverified source, and deduplicates final redirect
targets. The permanent regressions passed in the 68-assertion hosted shadow
transaction and the 11-test website suite. No hosted schema change was kept.
