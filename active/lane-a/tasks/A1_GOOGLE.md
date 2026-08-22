# A1 — Google ecosystem

Status: `PASSED`

Implementation worker: `01a02935-2305-7042-bd6c-a701ed2b04fd`, attested as `sol_advisor_terra_implementer`, `gpt-5.6-terra`, `xhigh`.

Accepted manifest: `49052726836c76c63089c2c735c0b5532c2974831348cf049495ceed8d389733`
Implementation commits: initial `7b207341a242e81bca8bd2593f067968a7b52478`; release-blocking metric-provenance repair `043935c714e19d636b638575c8b73a63c851de48`
Final fresh reviewer verdict: `SHIP`

Execute only after A0 passes. Cover Google Ads, GA4, Tag Manager, Search, Merchant Center, and YouTube from current specific first-party documentation. Target 25–35 qualified sources and at least five retrieval tests. Freeze a Google sub-pack manifest.

## Bounded worker objective

Implement only A1 under `data/marketing-core-v0.2-candidate/lane-a/a1/`. Do not begin A2, import production data, mutate frozen v0.1, or edit parent-owned orchestration state.

## Required coverage

- Google Ads hierarchy, current campaign types and deprecations, objectives, goals, budgets, bidding, targeting, creative assets, experiments, reporting, measurement, and consent.
- Google Ads API authentication/access, developer tokens, account hierarchy, GAQL reporting, conversion uploads, batch jobs, quotas, versions, lifecycle, errors, and change events.
- GA4 recommended/custom/ecommerce events, key events, user properties, Measurement Protocol, attribution, audiences, retention, BigQuery, cross-domain measurement, referral/internal-traffic controls, and debugging.
- Tag Manager web and server-side containers.
- Search Central and Search Console mechanics, including crawling, indexing, robots, sitemaps, canonicals, structured data, JavaScript SEO, Core Web Vitals, spam policies, manual actions, international targeting, and reporting.
- Merchant Center product data, free listings, Shopping, disapprovals, promotions, shipping/returns, availability, and Merchant API.
- YouTube advertising formats and objectives plus Data API, Analytics API, publishing, metadata, copyright/music, brand safety, and audience reporting.

## Required artifacts

- Current first-party source, search-query, claim, evidence, qualification, challenge, scenario, and retrieval-test records.
- A1-specific platform mappings that reference A0 stable canonical IDs without falsely merging non-equivalent metrics.
- Deterministic JSONL and CSV exports with a hashed A1 sub-pack manifest.
- A1 builder/validator/test coverage for rights, exact locators, version/access fields, deprecations, references, vendor labels, and manifest reproducibility.
- Source coverage, rights, platform coverage, and open-gap documentation updates.

## Acceptance criteria

- 25–35 qualified official sources unless a lower count is justified by stronger source consolidation.
- Every mechanics/policy claim has one current official source and exact locator.
- Every API claim records current version status and access/authentication conditions.
- Volatile sources have review dates; visible update/effective dates are recorded, unavailable dates are explicit.
- Vendor performance claims are labeled and qualified; no product recommendation is treated as strategic proof.
- At least five retrieval tests, with attribution and incrementality kept distinct.
- Parent verification and a fresh Sol verdict of `ship`.

## Completion

- 87 qualified direct official sources, 201 source-supported claims/evidence/qualification chains, 35 completed challenges, 20 scenarios, eight retrieval tests, and 164 atomic coverage topics.
- Generic validators reject cross-wired claims/evidence/qualifications, incorrect A0 locators, wrong source/sub-pack/platform relationships, unsupported approvals, and non-reproducible manifests.
- The permitted release-blocking repair added exact first-party definitions and semantic pins for all eight platform mappings. A1 is closed again unless another release-blocking validator defect is found.
