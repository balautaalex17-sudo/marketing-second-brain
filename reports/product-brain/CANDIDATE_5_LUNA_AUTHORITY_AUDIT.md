# Candidate.5 Luna Authority Audit

```yaml
auditor: fresh_luna_authority_membership_routing
audited_commit: b3c2fad10cf99aa4294bf98ff5938d5a65eebb7b
mode: read_only_adversarial
status: FINDING_FIXED
confirmed:
  - PB-C5-011
rejected:
  - PB-C5-015
local_database: BLOCKED_DOCKER_UNAVAILABLE
hosted_verification: ROLLBACK_ONLY
```

The audit reproduced a multi-problem outage: the server preserved problem
priority while PostgreSQL alphabetized the echoed problem and route arrays.
Because the server compares the exact route metadata, valid non-lexical plans
failed closed. PostgreSQL now deduplicates with ordinality and preserves the
server order; the focused TypeScript regression and hosted shadow pgTAP suite
pass.

The claimed UNKNOWN-route failure was rejected. Parent execution against the
frozen route data returned `UNKNOWN` with `MC03-ROUTER-020`, satisfying the
bounded route requirement.
