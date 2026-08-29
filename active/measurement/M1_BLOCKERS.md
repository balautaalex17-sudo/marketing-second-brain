# Measurement M1 Blockers

## Release blockers

1. Measurement M1 is intentionally not deployed. A staged database deployment decision remains a
   separate release action after the source candidate is merged and reviewed.

The post-Track-A source gate is closed: Candidate.6 is in `origin/main`, the Measurement branch is
rebased, migration order is corrected, and repository/Product Brain/database reruns pass.

## Environment limitation

Local Docker/Podman parity is unavailable on this machine, matching the repository's recorded
environment limitation. Database behavior is therefore verified through a transaction-scoped hosted
development run that rolls back all M1 DDL and fictional fixtures. Local `supabase db reset` and
`supabase test db` remain pending until a container runtime is available.

The hosted rollback run currently passes all 123 pgTAP assertions. It is verification evidence,
not a deployment.

## Non-blocking runner issue

The shared bare Vitest scripts still omit the repository `@/` alias configuration. Their aliased
Product suites fail during import, while the same complete 45-file, 455-test suite passes with
`tests/measurement-vitest.config.ts`. Track B does not change shared package scripts.

## Deferred by design, not blockers

- live provider connectors;
- Product Brain measurement bridge;
- Growth Diagnostician;
- Experiment Ledger integration;
- consequential marketing actions.

These are explicitly outside M1 and must not be added to clear the persistence candidate.
