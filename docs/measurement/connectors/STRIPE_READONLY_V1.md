# Stripe Read-only Billing Connector Candidate

**Contract:** `measurement.connector.v1`

**Candidate:** `stripe.readonly-billing@1.0.0-candidate.1`

**Authority:** untrusted staging evidence only

**Live status:** not configured, not authorized, and not verified

## Candidate boundary

This package reads injected synthetic Stripe list responses for charges, PaymentIntents, invoices,
refunds, disputes, and subscriptions. It never creates its own HTTP client, accepts only the exact
`credential-ref://measurement/<opaque-id>` locator, issues only modeled `GET` requests, and cannot
write canonical Measurement records or take Stripe actions.

Construction binds one exact tenant, business, connection ID, opaque credential reference, and
Stripe account ID. Every context-bearing operation must match that connection, and the HTTP
transport rejects a resolved credential for a different Stripe account before making a request.

The cursor walks a fixed resource order and uses Stripe's `starting_after` list cursor. The caller
chooses a page size from 1 through 100. A partial response, invalid cursor, permission loss, missing
or changed `Stripe-Version`, invalid list shape, or unknown status fails closed. Unknown statuses are
isolated as row rejections, while partial pages cannot advance checkpoints.

## Mapping policy

| Stripe evidence          | Untrusted staging mapping                                             | Important limitation                                                     |
| ------------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| succeeded charge         | `FINANCIAL_ENTRY / REVENUE`                                           | no fees, taxes, costs, FX, attribution, or margin claim                  |
| pending or failed charge | behavioral status event                                               | not revenue                                                              |
| PaymentIntent            | behavioral status event                                               | intended or succeeded intent is not counted again as revenue             |
| invoice                  | behavioral status event                                               | invoice amount is preserved as evidence but not counted again as revenue |
| succeeded refund         | positive `FINANCIAL_ENTRY / REFUND` linked to the charge              | unresolved charge link is rejected                                       |
| lost dispute             | positive `FINANCIAL_ENTRY / CHARGEBACK` reversal linked to the charge | other dispute states remain behavioral                                   |
| subscription             | behavioral status event                                               | no MRR, ARR, retention, or churn metric is inferred                      |

Source currency is uppercased but otherwise preserved. No exchange rate or reporting currency is
added. Customer references are one-way hashed before staging. Provider metadata, `client_secret`,
raw customer IDs, and provider-supplied tenant or business identifiers are discarded.

Object changes with the same Stripe ID and a different safe payload become deduplication conflicts;
they never overwrite staged evidence silently. Refunds and lost disputes are append-only lineage
rows targeting the deterministic original charge record. Existing M0/M1 validation and owner review
remain mandatory.

Provider quality signals remain paired with their staging IDs in the governed M1 import candidate,
so cost-coverage and non-causality blockers are not lost at the staging handoff. The candidate still
sets `canonicalWriteAuthorized: false`.

## Fixed quality blockers

Every financial row carries:

- `STRIPE_COST_TAX_FEE_COVERAGE_INCOMPLETE` because this candidate does not read balance
  transactions, tax detail, or included-cost sources;
- `STRIPE_CAUSAL_ATTRIBUTION_UNAVAILABLE` because billing evidence cannot establish incrementality;
- `STRIPE_UNTRUSTED_READONLY_STAGING` because provider evidence has no canonical authority.

These blockers make the candidate useful for review without pretending it can produce contribution
margin or causal campaign performance.

## Official API facts used

- Stripe list endpoints use cursor pagination, `starting_after`, `has_more`, and a bounded `limit`:
  <https://docs.stripe.com/api/pagination>
- API versions can be pinned with `Stripe-Version` and must be upgraded deliberately:
  <https://docs.stripe.com/api/versioning>
- Object shapes and status sets:
  [charges](https://docs.stripe.com/api/charges/object),
  [PaymentIntents](https://docs.stripe.com/api/payment_intents/object),
  [invoices](https://docs.stripe.com/api/invoices/object),
  [refunds](https://docs.stripe.com/api/refunds/object),
  [disputes](https://docs.stripe.com/api/disputes/object), and
  [subscriptions](https://docs.stripe.com/api/subscriptions/object)
- Stripe uses `401` for invalid authentication, `403` for insufficient permission, and `429` for
  too many requests: <https://docs.stripe.com/api/errors>
- Rate-limited responses can include `Stripe-Rate-Limited-Reason`; callers must perform any bounded
  backoff outside this connector: <https://docs.stripe.com/rate-limits>

The fixture pins an example API version for deterministic tests. Production must select and approve
its own version after a sandbox schema review; this document does not claim that the fixture version
is Stripe's current version.

## Live gates still open

1. Select an approved Stripe account and data owner without taking IDs from provider payloads.
2. Store real credentials in an approved secret store and resolve only the opaque reference.
3. Approve required read scopes and prove permission-loss behavior in a Stripe sandbox.
4. Pin an approved API version and validate every modeled object against sandbox responses.
5. Add balance-transaction, tax, and cost sources before any contribution-margin use.
6. Approve privacy retention for hashed customer references and source financial evidence.
7. Run M0/M1 quality, reconciliation, human, privacy, finance, and release-owner reviews.

No live network, credential, account approval, canonical write, causal use, or action authorization is
present in this candidate.
