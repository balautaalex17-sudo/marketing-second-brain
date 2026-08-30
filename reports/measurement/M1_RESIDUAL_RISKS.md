# Measurement M1 Residual Risks

> **Historical pre-staging snapshot with current corrections.** M1 later passed authorized
> nonproduction staging verification. The shared Vitest alias issue named in the original snapshot
> is fixed in the current local integration candidate. See the
> [current release state](../../docs/release/CURRENT_RELEASE_STATE.md).

## Release blockers

1. M1 is verified only in authorized nonproduction staging. Production deployment still requires a
   separate reviewed release action.

## Environment and operational risks

- Local Docker/Podman database parity is unavailable. The database suite passed in a hosted
  development project inside one transaction that rolled back all M1 DDL and fixtures.
- Resolved after this snapshot: shared Vitest scripts now use the alias-aware runner configuration,
  and the complete integrated suite passes. This is no longer repository tooling debt.
- No trusted connector worker exists. Manual owner/admin evidence cannot assert `COMPLETE`; future
  connectors need separately reviewed credentials, scopes, retry behavior, and completeness rules.
- `ALL_OR_NOTHING` is deliberately unsupported. M1 rejects that policy explicitly and supports only
  row-isolated content validation.
- Duplicate row numbers are treated as a malformed batch envelope and reject the staging call
  atomically. This does not weaken isolation for content-invalid rows.
- Exact deduplication deliberately includes provider and source identity. M1 does not auto-merge a
  semantically similar record relabelled under another source because that equivalence is ambiguous;
  future trusted connectors must surface cross-source candidates for governed reconciliation.
- The current synthetic matrix proves provider-neutral persistence semantics. Provider-specific
  payload evolution and production-volume performance remain deferred with the live connectors.

## Explicitly deferred scope

The Product Brain bridge, Growth Diagnostician, Experiment Ledger, live providers, causal or
incrementality claims, and consequential marketing actions remain absent by design.
