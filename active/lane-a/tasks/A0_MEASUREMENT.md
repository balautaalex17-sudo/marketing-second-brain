# A0 — Cross-platform measurement foundation

Status: `PASSED`

Runtime: Fresh worker `01a028ff-c244-7281-8dcf-ae20393c7b17` is attested as `sol_advisor_terra_implementer`, `gpt-5.6-terra`, `xhigh`.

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

## Completion packet

```yaml
subpack: A0
status: PASSED
sources_added: 10
claims_added: 11
qualifications_added: 8
playbooks_added: 0
scenarios_added: 25
retrieval_tests_added: 8
files_changed:
  - data/marketing-core-v0.2-candidate/lane-a/a0/**
  - data/marketing-core-v0.2-candidate/lane-a/README.md
  - lib/marketing-core/lane-a/build-a0-measurement.mjs
  - scripts/validate-lane-a.mjs
  - tests/unit/lane-a-marketing-core.test.ts
  - docs/LANE_A_MEASUREMENT_DICTIONARY.md
  - docs/LANE_A_IMPLEMENTATION.md
  - docs/INDEX.md
  - reports/lane-a/**
  - package.json
tests_executed:
  - npm run lane-a:a0:build
  - npm run lane-a:validate
  - npm run docs:check
  - npm run format:check
  - npm run lint
  - npm run typecheck
  - npm run test
  - npm run marketing-core:validate
  - npm run build
tests_blocked:
  - npm run db:test: LOCAL_DATABASE_UNAVAILABLE at 127.0.0.1:54322
exit_criteria_passed:
  - canonical dictionary and stable IDs exist
  - attribution terms are normalized
  - duplicate-conversion risks are documented
  - limitations and safe responses are retrievable
  - reciprocal non-equivalence and false-merge tests pass
  - parent verification passed
  - fresh post-fix Sol verdict was ship
human_review_required:
  - qualified measurement-domain review
  - rights/legal review
  - release-owner review
  - production-import authorization
open_blockers:
  - LOCAL_DATABASE_UNAVAILABLE
  - NO_LIVE_RETRIEVAL_EVALUATION
commit_sha: 250e1127a75b6495173cc431f8b421afc267f5fd
next_subpack: A1
```
