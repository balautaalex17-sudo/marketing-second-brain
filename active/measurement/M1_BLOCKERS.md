# Measurement M1 Blockers

## Release blockers

1. Track A / Product Brain Candidate.6 is not merged into `origin/main`. The required post-Track-A
   rebase, migration-order check, full repository rerun, and Product Brain regression run cannot yet
   be completed.
2. Measurement M1 is intentionally not deployed. A staged database deployment decision remains a
   separate release action after the source candidate, rollback-only database verification, Track A
   rebase, and final review are complete.

## Environment limitation

Local Docker/Podman parity is unavailable on this machine, matching the repository's recorded
environment limitation. Database behavior is therefore verified through a transaction-scoped hosted
development run that rolls back all M1 DDL and fictional fixtures. Local `supabase db reset` and
`supabase test db` remain pending until a container runtime is available.

## Deferred by design, not blockers

- live provider connectors;
- Product Brain measurement bridge;
- Growth Diagnostician;
- Experiment Ledger integration;
- consequential marketing actions.

These are explicitly outside M1 and must not be added to clear the persistence candidate.
