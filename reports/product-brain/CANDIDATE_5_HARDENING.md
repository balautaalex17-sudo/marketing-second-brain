# Product Brain Candidate.5 Hardening

## Outcome

Candidate.5 fixes fifteen confirmed trust-boundary flaws while keeping
Candidate.4 immutable. The final implementation commit is
`0bb0a0de5eccf684bc67fadb6f07d838623f1171`; the Candidate.5 manifest hash is
`065074c2ee23fcf91a17d1aa7d9f3bcb0b68b8d3e922ca65108806422cd73c97`.

## Main repairs

- tenant-bound, actor-bound business membership administration;
- canonical business-role UI permissions;
- durable 1-25 page website ingestion with one-page transport scope;
- truthful ownership, rights, and robots provenance;
- run-owned staging, replay safety, cancellation, and redirect deduplication;
- separate candidate review, confirmation evidence, and fact promotion;
- one priority-preserving multi-problem route plan;
- server-authority route tickets instead of client-supplied route arrays;
- independently gated contradiction and qualification retrieval;
- deterministic Product, route, omission, Professional-release, and final
  context hashes.

## Verification

```yaml
professional_hardening: 103/103
professional_synthesis: 14/14
product_frozen: 61/61
candidate_5_release: 4/4
product_runtime: 43/43
repository: 405/405
production_build: PASS_16_ROUTES
exact_hosted_migration: PASS_ROLLED_BACK
hosted_shadow_pgtap: 74/74_ROLLED_BACK
browser_smoke: BLOCKED_ENVIRONMENT
```

Two fresh Luna audits found four reproducible issues, all fixed. One suspected
UNKNOWN-route failure was rejected by parent reproduction. The one fresh
Terra reviewer returned `FIX_FIRST`; its authenticated route-forgery HIGH was
reproduced, fixed, and regression-tested without starting another broad review
loop.

## Non-claims

No migration was committed to hosted Supabase. No customer data was ingested,
no authenticated Candidate.5 browser flow was claimed, branch protection was
not changed, and no production, publishing, spending, or other consequential
authority was enabled.
