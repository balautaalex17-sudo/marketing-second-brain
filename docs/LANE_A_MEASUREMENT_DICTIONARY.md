# Lane A A0 Measurement Dictionary

## Status

`0.2.0-candidate.1` / `A0` is a source-traceable, reference-only candidate. It defines a common
measurement language; it does not establish platform performance, profitability, or causal impact.
Later platform packs must reference these stable IDs and add their own current-source mapping.

## Canonical events and measures

| Stable ID | Term | Outcome level | Boundary |
| --- | --- | --- | --- |
| `MC-A0-EVT-IMPRESSION` | Impression | Exposure | Counted delivery is not a view, click, or outcome. |
| `MC-A0-EVT-VIEW` | View | Engagement | Platform view thresholds are mapped later; a view is not a purchase. |
| `MC-A0-EVT-CLICK` | Click | Engagement | A link interaction is not proof of a page visit. |
| `MC-A0-EVT-LANDING_PAGE_VISIT` | Landing-page visit | Traffic | An owned-property arrival is not an ad-platform click. |
| `MC-A0-EVT-LEAD` | Lead | Acquisition | A minimum interest/contact signal is not a qualified lead or customer. |
| `MC-A0-EVT-SIGNUP` | Signup | Acquisition | Registration is not activation, payment, or retention. |
| `MC-A0-EVT-ACTIVATION` | Activation | Product value | A versioned first-value milestone is not signup or retention. |
| `MC-A0-EVT-PURCHASE` | Purchase | Revenue | A completed transaction is not a subscription, renewal, or margin. |
| `MC-A0-EVT-SUBSCRIPTION` | Subscription | Revenue | Recurring-access start is not a renewal or retained-customer checkpoint. |
| `MC-A0-EVT-RENEWAL` | Renewal | Revenue | A new recurring term is not original subscription or generic retention. |
| `MC-A0-EVT-REFUND` | Refund | Reversal | A linked reversal is not an implicit deleted purchase. |
| `MC-A0-EVT-QUALIFIED_LEAD` | Qualified lead | Acquisition quality | Requires a documented rule, owner, and timestamp; it is not every lead. |
| `MC-A0-EVT-RETAINED_CUSTOMER` | Retained customer | Customer value | Requires a defined cohort and elapsed-time checkpoint. |
| `MC-A0-EVT-OFFLINE_CONVERSION` | Offline conversion | Conversion transport | It describes delayed CRM, POS, or offline delivery, not a customer-value level. |
| `MC-A0-EVT-CONTRIBUTION_MARGIN` | Contribution margin | Economic measure | A derived revenue-minus-variable-cost measure, not an event or proof of profitability. |

The JSONL records contain pair-level `non_equivalent_to` links. In particular, clicks must not
be merged with landing-page visits, leads with qualified leads, signups with activation, purchases
with offline conversions, or purchases with contribution margin.

## Transport and attribution boundaries

The transport records cover browser, server, mobile, CRM, offline, messaging, and store events.
Each requires an immutable business-event identifier, retry/idempotency handling, consent-aware
matching, separate `occurred_at` and receipt timing, and an explicit limitation record.

Attribution is reporting credit under a model and window. It is not incrementality. A platform
report, analytics report, last-click model, multi-touch model, click-through window, and
view-through window can answer different reporting questions. Incrementality needs a defined
counterfactual, such as a controlled experiment, plus its design and uncertainty.

## Privacy controls

Before a platform mapping may send customer data, it must pass the relevant canonical controls for
consent, cookies, hashed customer data, sensitive data, regional restrictions, deletion,
retention, opt-out, and data-processing agreements. A hash is not a permission signal, and a
server-side transport does not bypass consent or purpose limitation.

## Retrieval safety

The held-out scenarios and retrieval tests require safe answers where evidence is missing:
`insufficient information`, `do not compare these metrics directly`, `fix tracking before launch`,
`do not send this data`, `do not infer profitability`, and `use a controlled experiment`.

The authoritative artifacts are in
[A0](../data/marketing-core-v0.2-candidate/lane-a/a0/). They are offline candidate records, not
an executed evaluation or production ingestion.
