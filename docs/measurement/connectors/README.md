# Measurement Connector Conformance

This package defines the contract every future analytics, billing, CRM, ad-cost, or product-event
connector must satisfy before a provider sandbox is considered. It contains no live integration,
credentials, network transport, database change, action authority, or Product Brain bridge.

## One command

```text
npm run measurement:connectors:conformance
```

The command preserves the 72-case baseline: all 24 provider cases run against the three local
simulators. It also runs 18 focused adversarial security and operations tests. The command prints
one line beginning with `MEASUREMENT_CONNECTOR_CONFORMANCE_REPORT=`. The remainder of that line is
JSON using `measurement.connector-conformance-command.v1`; the machine report covers only the
stable 72 provider/case executions.

Each case returns exactly one of:

- `PASS`: declared behavior met the contract;
- `FAIL`: declared or required behavior violated the contract;
- `UNSUPPORTED_CAPABILITY`: the connector did not declare the optional capability;
- `BLOCKED_BY_PROVIDER`: the fixture could not prove a declared capability because the provider
  sandbox itself blocked it.

Unsupported optional capabilities do not make the connector report fail. Any `FAIL` makes the
overall report fail. A provider block becomes the overall result when no case fails.

## Trust flow

```text
local provider fixture
→ connector staging envelope
→ existing M0 adapter validation
→ existing M1 governed import preparation
→ owner/admin commit and existing Measurement quality gates
→ canonical records
```

The connector stops at the staging envelope. It cannot write canonical rows, approve metric
definitions, create Product Brain facts or directives, claim causal effects, enable actions, or
bypass Measurement quality gates.

Connector diagnostics discard connector-provided log values and emit only fixed or typed failure
messages. This prevents a provider error, credential reference, or unexpected payload from becoming
persisted machine-report evidence.

See [CONNECTOR_CONTRACT.md](CONNECTOR_CONTRACT.md) for implementation rules and
[CONFORMANCE_CASES.md](CONFORMANCE_CASES.md) for the case catalog.

## Provider candidates

- [Stripe read-only billing](STRIPE_READONLY_V1.md): bounded list adapters with an injected
  transport, append-only refund lineage, and synthetic official-shape verification.
- [GA4 Data API read-only](providers/GA4_READ_ONLY.md): bounded `runReport` adapter with injected
  auth/transport, deterministic pagination, aggregate-only staging, and synthetic official-shape
  verification. It is not a live connector.
- [Meta read-only paid media](META_READ_ONLY.md): bounded GET-only account, campaign, ad set, ad,
  and daily-spend adapter with an injected transport and synthetic official-shape verification.
