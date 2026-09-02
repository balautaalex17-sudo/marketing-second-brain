# Measurement Connector Conformance

This package defines the contract every future analytics, billing, CRM, ad-cost, or product-event
connector must satisfy before a provider sandbox is considered. Server-only GA4, Stripe, and Meta
HTTP transports plus a bounded OAuth callback boundary now make sandbox reads implementable without
placing credential material in connector state. No provider sandbox was contacted in this cycle,
and this package still contains no production credential store, database change, action authority,
or Product Brain bridge.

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

## Sandbox-ready server boundary

`live-credential.ts` resolves an opaque credential reference only on the server and rejects the
request unless provider identity, exact read-only scopes, account binding, expiry, and revision are
valid. `oauth-callback.ts` consumes one-time state, requires an HTTPS callback, exchanges a code,
stores secrets through an injected vault writer, and returns only an opaque reference and a hashed
account binding. It permits only sandbox credentials and never authorizes provider writes.

The server-only HTTP transports are deliberately narrow:

- GA4 calls `runReport` for the credential-bound property, with a timeout and typed failure mapping.
- Stripe performs bounded GET list reads with an explicit API version, connected-account binding,
  cursor pagination, and safe rate-limit headers. The OAuth callback rejects Stripe platform flows;
  the `read_only` OAuth permission is limited to Stripe Apps/Extension integrations.
- Meta performs version-pinned GET reads for the configured business/account and supports a
  server-computed `appsecret_proof` without exposing it to connector output.

Automated tests inject fake HTTP responses. Therefore `sandboxReady` is true at the source-contract
level, while `liveProviderRun`, `liveCredentialsVerified`, and `customerDataVerified` remain false.
