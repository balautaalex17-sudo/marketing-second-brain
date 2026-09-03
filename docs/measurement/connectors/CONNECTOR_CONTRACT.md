# Provider-neutral Connector Contract

## Interface

`MeasurementConnector<TRawRecord>` is the required interface. An **interface** is a TypeScript
contract that lists the fields and operations an implementation must provide.

Every connector provides:

1. connector identity, semantic version, and connector-contract version;
2. declared capabilities;
3. authentication state using only an opaque credential reference;
4. pinned and observed source schema versions;
5. initial cursor and source watermark;
6. page fetch;
7. normalization into connector staging records;
8. stateful deduplication;
9. correction, reversal, and refund lineage handling;
10. health, rate-limit, and schema-drift reports;
11. serializable checkpoint and scope-checked resume;
12. reconciliation.

An **opaque credential reference** is only a locator such as
`credential-ref://measurement/connection-123`. It is not the token, password, key, cookie, or
authorization header itself. The runtime grammar is exact:

```text
credential-ref://measurement/<opaque-id>
```

`<opaque-id>` is 1-128 ASCII letters, digits, dots, underscores, or hyphens; it must begin and end
with a letter or digit. Queries, fragments, extra path segments, whitespace, percent encoding,
userinfo, secret-related labels, secret-shaped values, extra object fields, getters, symbols, and
non-plain objects are rejected. Credential references may appear only in trusted connector context
and authentication state. They must not appear in provider responses, staging rows, checkpoints,
logs, or machine reports.

## Least-privilege connection decision

`assessConnectorOperationalState` joins five reports at one fail-closed boundary:

1. authentication, including explicit expiry and revocation;
2. a connection-specific scope policy with required, allowed, and forbidden scopes;
3. connector health;
4. pinned-versus-observed schema drift;
5. reconciliation state.

A connection may fetch only when its credential reference matches trusted context, every required
read scope is granted, no excess or forbidden scope is present, and authentication and health are
not blocked. Degraded health or schema drift prevents checkpoint advancement. A schema issue or an
unresolved/unavailable reconciliation report prevents a governed import candidate. Contradictory
`HEALTHY` or `MATCH` claims fail closed.

`REVOKED` and `AUTH_REVOKED` are distinct from expiry. This keeps intentional credential shutdown
auditable instead of misclassifying it as an ordinary timeout or permission error.

## Redaction invariant

Connector log calls are intercepted during conformance and their values are discarded rather than
retained. Machine-report failures use fixed text or typed error codes, never raw provider exception
messages. Staging rejects credential-reference strings, configured sensitive sentinels,
credential-shaped keys, and common secret-shaped values even when they appear under harmless field
names or inside embedded JSON.

## Staging boundary

`ConnectorStagingRecord` is not a canonical Measurement record. It preserves connector identity,
trusted tenant/business scope, provider identity, source schema and payload versions, timing,
operation, deterministic hashes, quality signals, and an optional untrusted `m0Row`.

- Upserts, corrections, reversals, and refunds require an `m0Row` that the existing M0 manual
  adapter can validate.
- Tombstones must not contain an `m0Row`. They remain reconciliation evidence because M0/M1 history
  is append-only.
- Connector scope always comes from `ConnectorContext`; provider-supplied tenant or business fields
  are untrusted.
- Unknown enum values are rejected as isolated staging errors. A connector must not guess their
  meaning.
- Currency conversion requires real exchange-rate provenance. A connector must preserve the source
  currency and flag a mismatch rather than inventing a rate.

`createGovernedImportCandidate` only packages rows that passed staging security and M0 schema
validation. Each importable row carries its staging ID and provider quality signals into the
handoff so sampling, partial-data, cost-coverage, and non-causality blockers are not discarded.
It explicitly returns `canonicalWriteAuthorized: false` and points to `M1_GOVERNED_IMPORT`; the
existing M1 owner/admin, RLS, idempotency, row-isolation, and quality controls remain authoritative.

## Adding a future connector

1. Implement `MeasurementConnector<YourRawRecord>` under the connector package.
2. Build a fully local synthetic fixture implementing `ConnectorConformanceFixture`.
3. Declare only capabilities the provider and connector genuinely support.
4. Run `npm run measurement:connectors:conformance` with the fixture registered in the focused test.
5. Keep provider-sandbox testing separate. The conformance test lane blocks network entry points.

Do not add provider credentials, real exports, network mocks that contact external hosts, database
migrations, or direct canonical write methods to the connector.
