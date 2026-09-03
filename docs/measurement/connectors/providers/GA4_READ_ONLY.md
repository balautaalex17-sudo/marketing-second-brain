# GA4 Data API read-only connector candidate

Status: source candidate, synthetic verification only. It is not live, deployed, or authorized to
write canonical Measurement records.

## Exact surface

The connector implements one bounded GA4 Data API operation:

```text
POST /v1beta/properties/{numeric-property-id}:runReport
dimensions: date, streamId, eventName
metric: eventCount
scope: https://www.googleapis.com/auth/analytics.readonly
```

Google documents `runReport` as a property-scoped POST operation and permits the read-only scope.
The API supports offset/limit pagination, with a provider maximum limit of 250,000 rows. This
candidate imposes smaller independent limits: 1,000 rows per request, 10,000 rows per configured
read, and an inclusive 31-day window. Requests include stable dimension ordering, exclude empty
rows, request quota state, and use a query-bound cursor.

Primary references:

- [runReport request, response, path, pagination, and authorization scopes](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/properties/runReport)
- [GA4 Data API reporting basics and pagination](https://developers.google.com/analytics/devguides/reporting/data/v1/basics)
- [GA4 Data API dimension and metric schema](https://developers.google.com/analytics/devguides/reporting/data/v1/api-schema)
- [GA4 Data API order-by contract](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/OrderBy)

## Trust and credential boundary

The connector receives only `credential-ref://measurement/<connection-id>`. An injected auth
inspector and transport own credential resolution. Runtime configuration rejects extra fields, so
an access token, refresh token, client secret, or provider credential cannot be passed through the
connector object.

Fetch requires exactly the least-privilege `analytics.readonly` scope. Expired, revoked, missing,
malformed timestamp evidence, or broader write-capable scope states fail before the transport runs.
Construction binds one exact tenant, business, connection ID, and opaque credential reference;
every runtime fetch, normalization, report, checkpoint, and resume context must match it. The
property name is validated as `properties/<numeric-property-id>`, but that provider identifier never
becomes a trusted tenant or business identifier.

Google's quickstart identifies `analytics.readonly` as the read-only scope:

- [GA4 Data API quickstart and scope](https://developers.google.com/analytics/devguides/reporting/data/v1/quickstart)

## Staging semantics

Each provider row becomes an untrusted `BEHAVIORAL_EVENT` M0 candidate named
`GA4_DAILY_EVENT_AGGREGATE`. The original event name and integer count remain properties. This is
explicitly an aggregate report row, not an individual event, conversion, causal effect, or
attribution claim.

`date` is a provider reporting bucket. The connector uses that date at UTC midnight only as the
staging boundary and retains the reported property time zone in metadata. The source watermark
describes the configured report horizon and receipt time. It is not evidence that GA4 data is final,
complete, or causally attributable.

The parser fails closed on unknown response/header/row/quota shapes. An unknown metric enum is
row-isolated. Sampling, privacy thresholding, high-cardinality other-row loss, schema restriction,
connector row-limit truncation, and short/partial pages become explicit quality-review signals and
a `PARTIAL` page watermark where observed. Google documents these response metadata fields and
warns that reporting data can differ across surfaces and change as processing completes:

- [response metadata: sampling, thresholding, data loss, and schema restrictions](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/ResponseMetaData)
- [reporting data expectations and processing caveats](https://developers.google.com/analytics/devguides/reporting/data/v1/reporting-data-expectations)

## Pagination, replay, and quota

The cursor contains only a version, a hash of the bounded query, and the next offset. Its schema
version is checked before fetch and resume. It contains no
credential or raw property ID. A checkpoint is refused for a partial page, a mismatched connector,
tenant, business, version, query cursor, or source schema.

Identical injected responses produce identical staging IDs, payload hashes, cursors, and response
IDs. The connector does not retry internally. Typed timeout, rate-limit, quota-exhaustion,
expired-auth, revoked-auth, permission, provider, and schema errors remain visible to orchestration.
`Retry-After` and the lowest returned quota balance are exposed without retaining provider response
detail. Google documents separate token, concurrency, thresholded-request, and server-error quotas:

- [GA4 Data API quotas](https://developers.google.com/analytics/devguides/reporting/data/v1/quotas)
- [property quota response shape](https://developers.google.com/analytics/devguides/reporting/data/v1/rest/v1beta/PropertyQuota)

## Live enablement gates

All must pass before a real connection is considered:

1. Production secret-vault resolution remains behind the injected transport and proves tokens never
   enter logs, checkpoints, staging, or errors.
2. OAuth installation proves exact read-only scope, refresh/revocation handling, tenant-bound
   connection ownership, and re-consent behavior.
3. A staging account verifies the pinned metadata and report response shape, pagination, quota,
   thresholding, sampling, row-cap, and late-data behavior without canonical writes.
4. Privacy/rights review approves requested dimensions, retention, erasure, access controls, and
   operator-facing disclosures.
5. Measurement quality owners approve aggregate-row semantics and downstream exclusion from causal
   attribution.
6. Release owners enable monitored, reversible, read-only ingestion. Canonical import and every
   external action remain separately gated and out of scope.

Synthetic tests make no network calls and do not establish live API compatibility or production
reliability.
