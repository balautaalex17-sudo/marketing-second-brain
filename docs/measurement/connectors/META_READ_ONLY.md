# Meta Marketing API Read-Only Connector Candidate

Status: `SOURCE_CANDIDATE / SYNTHETIC_LOCAL_ONLY / UNVERIFIED_LIVE`

This candidate adds a production-shaped Meta Marketing API adapter without adding a live transport,
token, network call, provider mutation, canonical write, or deployment claim. The host must inject a
transport that resolves the credential reference outside the adapter. The checked-in fixture is
fully synthetic.

## Authority boundary

The connector can request and validate:

- one trusted ad account, including its Meta business, currency, and timezone;
- bounded campaign metadata;
- bounded ad set metadata;
- bounded ad metadata;
- daily ad-level insights for one explicitly bounded reporting window.

Only positive platform-reported spend becomes an untrusted `FINANCIAL_ENTRY` staging candidate.
Campaign, ad set, ad, impressions, clicks, reach, and frequency remain provider provenance metadata.
They do not become behavioral outcomes, attribution evidence, causal effects, approved facts, or
action authority.

The output path remains:

```text
injected Meta GET transport
→ strict provider response validation
→ untrusted connector staging
→ existing M0 validation
→ M1 governed import candidate with canonicalWriteAuthorized: false
```

No method creates or changes campaigns, ad sets, ads, creatives, budgets, publishing state, or
spend. No connector method writes a database row.

## Connection contract

Each connection pins all of these values before a fetch:

- trusted Measurement tenant ID, business ID, and connection ID;
- exact `credential-ref://measurement/<opaque-id>` locator;
- numeric Meta business and ad-account IDs;
- exact Meta API version and derived field-set fingerprint;
- account currency and currency minor unit;
- account timezone plus the reviewed UTC offset for this reporting window;
- inclusive `since` and `until` dates, limited to 90 calendar days;
- page-size and pages-per-resource limits;
- authentication expiry and exactly one granted scope, `ads_read`.

The adapter rejects excess scopes such as `ads_management`. It never accepts a token, authorization
header, cookie, query-string credential, next-page URL, or provider error message. A deployment host
may resolve the opaque credential reference, but must never return credential material to this
adapter.

## Read request shape

The injected transport receives only `method: GET`. The opaque credential locator stays inside the
trusted connector context and is not copied into the provider request object. The request receives
an opaque paging cursor, not a next URL. Insights are requested at ad level with `time_increment=1`
and the pinned `time_range`. Attribution settings, actions, conversions, estimated business
outcomes, and mutation fields are not requested.

The sequence is fixed:

```text
account → campaigns → ad sets → ads → ad-level daily insights
```

Each resource has a bounded page count. Checkpoints contain only the connector cursor and accepted
Measurement watermark. They are bound to connector version, tenant, business, and source schema.
Partial pages cannot stage financial rows or advance a checkpoint.

## Fail-closed conditions

Fetching stops with a typed, fixed diagnostic when any of these occur:

- expired or revoked authentication;
- missing, excess, or lost permission;
- tenant, business, connection, Meta business, or ad-account mismatch;
- API version or schema-fingerprint drift;
- extra, accessor, hidden, symbol, cyclic, or otherwise non-plain response fields;
- unknown status enum or malformed provider field;
- currency, timezone, or reporting-window mismatch;
- unsafe paging cursor, page-size breach, or page-count breach;
- timeout, provider unavailability, or rate limit;
- changing or missing reconciliation totals.

Raw transport exceptions are deliberately collapsed to fixed diagnostics. A rate-limit response is
not retried inside the connector and cannot advance its checkpoint.

## Spend and time semantics

Spend is converted from the provider decimal string to an integer minor-unit amount without using
floating-point arithmetic. Unsupported fractional precision is rejected. Zero spend is not staged
as a financial entry.

Meta reporting dates are account-local dates. The adapter preserves the timezone, reviewed offset,
requested window, and row window in metadata, then converts the row's local end-of-day timestamp to
UTC for M0. The host must recheck the offset for every window that crosses a daylight-saving change;
the connector does not infer timezone rules.

The staged quality signals state that spend needs Measurement reconciliation and delivery counters
are non-causal platform reports. No attribution or business-outcome claim is created.

## Evidence pin

Field selection and semantic warnings use the repository's frozen official Meta source snapshot:

- `MC-A2-SRC-009`: Meta Ads Insights API documentation;
- `MC-A2-SRC-026`: Meta Insights breakdown documentation;
- `MC-A2-SRC-027`: Meta Insights limits and best-practices documentation;
- Lane A A2 subpack manifest SHA-256:
  `717caa70c3f1449351bcd0884a32c5e136413abfa49dc79fdaa9cbe4fe35f077`.

The fixture value `v25.0` is synthetic and is not a claim that this is the currently supported Meta
API version. Before any sandbox or production use, an owner must verify the selected version and
fields against current official Meta documentation, pin new source evidence, and rerun the tests.

## Verification

Run the focused offline suite:

```text
npx vitest run --config tests/measurement-connectors/vitest.config.ts \
  tests/measurement-connectors/meta-readonly.test.ts
```

The suite covers GET-only request construction, complete hierarchy traversal, paging, checkpoints,
idempotency, deduplication, M0 staging validation, M1 authority preservation, reconciliation,
credential and scope rejection, schema drift, unsafe response shapes, typed provider errors, partial
pages, zero and over-precision spend, and replay conflicts. It performs no network calls.

## Open human and live gates

All remain `PENDING` or `UNVERIFIED`:

- current Meta API version and field review;
- Meta app review and real `ads_read` permission;
- credential-vault integration and rotation test;
- sandbox request/response verification with a test ad account;
- data-owner review of currency, timezone, window, retention, and reconciliation;
- privacy/DPIA screening for the intended account and data flow;
- security review of the injected transport and secret isolation;
- rate-limit and provider-outage operations runbook;
- production deployment, monitoring, rollback, and release-owner decision.

Until those gates pass, this is an offline source candidate only.
