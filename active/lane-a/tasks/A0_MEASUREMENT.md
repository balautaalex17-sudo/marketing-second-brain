# A0 — Cross-platform measurement foundation

Status: `BLOCKED_WITH_RECORDED_REASON`

Blocker: The required Terra runtime role/model/effort metadata was not observable through the Sol Advisor inspector after two attempts. The worker was interrupted before any file mutation. Resume only with a fresh, verifiably routed Terra worker or an explicit user decision that changes the orchestration requirement.

## Objective

Create the canonical measurement vocabulary that every later platform mapping can reference without falsely merging non-equivalent events or attribution metrics.

## Required outputs

- Canonical event dictionary for impression, view, click, landing-page visit, lead, signup, activation, purchase, subscription, renewal, refund, qualified lead, retained customer, offline conversion, and contribution margin.
- Conversion-transport model for browser, server, mobile, CRM, offline, messaging, and store events, including identifiers, deduplication, customer matching, consent, and delays.
- Attribution dictionary covering click/view-through, windows, platform reporting, analytics attribution, incrementality, cross-device limits, delayed conversion, self-attribution, double counting, and offline limits.
- Privacy-control model covering consent, cookies, hashing, sensitive data, regional restrictions, deletion, retention, opt-out, and data-processing agreements.
- Source, claim, evidence, relationship, scenario, and retrieval-test records under the v0.2 candidate path.
- Deterministic validation and tests proving materially different terms are not falsely merged.

## Constraints

- First-party sources only where available.
- Reference-only rights default.
- Atomic claims, exact locators, access dates, version/update fields, and volatile review dates.
- No strategic profitability claim, attribution-causality claim, production import, or v0.1 mutation.

## Exit gate

- Canonical dictionary exists and is schema-valid.
- Platform mappings can reference stable IDs.
- Duplicate-conversion risks and measurement limitations are retrievable.
- Non-equivalence tests pass.
- Parent verification and fresh Sol review return `ship`.
