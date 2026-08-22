# Lane A A0/A1 Source Coverage

Access date: `2026-08-22`
Scope: official documentation mechanics only

| Area | Official source count | Covered boundary |
| --- | ---: | --- |
| Browser/server and offline conversion delivery | 4 | IDs, transaction/order deduplication, request shape, timing, and upload conditions. |
| Attribution and incrementality | 2 | Reporting-credit models versus a controlled treatment/control lift design. |
| Mobile tracking authorization | 2 | App Tracking Transparency authorization, status, and alternate-identifier boundary. |
| Deletion and identity matching | 2 | Analytics deletion workflow and signed-in User-ID conditions. |

All ten sources have a stable source/version ID, exact locator, canonical official URL, recorded
query ID, access date, and review due date no later than `2026-10-21`. The source inventory is
the canonical [A0 sources JSONL](../../data/marketing-core-v0.2-candidate/lane-a/a0/sources.jsonl).

Coverage is intentionally narrow. The current Google Ads offline-conversions guide includes a
post-`2026-06-15` developer-token eligibility boundary, so its order-ID duplicate behavior is not
treated as universal upload availability. The source set supports common vocabulary and safety
constraints, not a claim that every platform, jurisdiction, or business model has been mapped.

## A1 Google ecosystem

Access snapshot: `2026-08-22`
Review due: `2026-10-21` for every volatile source

| Area | Qualified official source count | Covered boundary |
| --- | ---: | --- |
| Google Ads | 43 direct, including shared Google Ads/GTM or Ads/YouTube records | Account hierarchy, types/objectives, named bid strategies/budgets, conversion configurations, targeting, creative policy/assets, experiments, and consent-mode boundary. |
| Google Ads API | 9 direct + 1 reused A0 source | Developer-token/auth access, account scope, GAQL, campaign/resource mutation, batch/partial failure, quotas, lifecycle, ChangeEvent, and offline-upload eligibility. |
| GA4 | 10 direct + 2 reused A0 sources | Events, ecommerce, key events, explorations, user properties, referrals/cross-domain/internal traffic, DebugView, retention/audiences/BigQuery, Measurement Protocol, and attribution. |
| Tag Manager | 2 direct/shared records | Web versus server containers and server-side routing boundary. |
| Search / Search Console | 9 direct | Crawl/render/index and robots-meta behavior, sitemaps, structured/product/mobile markup, Core Web Vitals, spam/manual actions, hreflang, and reporting aggregation. |
| Merchant Center / Merchant API | 7 direct | Product data, availability, shipping/returns, free listings, ProductInput, promotions, local inventory/pickup, and status/disapproval mechanics. |
| YouTube | 5 direct/shared records | Video ad formats/objectives/Shorts, Data/Analytics API access, publishing/metadata, audience dimensions, copyright/music, and content suitability. |

The canonical A1 inventory is [sources.jsonl](../../data/marketing-core-v0.2-candidate/lane-a/a1/sources.jsonl).
It contains 84 direct first-party source records, 27 source-constrained queries, 197
claims/evidence links, a fixed 160-topic atomic coverage matrix, and explicit reuse links to four A0
source versions. Coverage is pinned to ordered contract `A1_GOOGLE_COVERAGE_V2`
(`160` topics; SHA-256 `2f223bf94ddb4c57aeb1902fd95452682637e2a2ce8f2b9617358618b38c23f2`).
The 84-source total is a documented evidence-quality exception to the 25–35 planning
target: it preserves one exact current first-party claim/evidence/source/locator chain for every
independently checkable mandatory mechanic rather than falsely consolidating them. Visible source-date
snapshots are retained where captured; every other source declares that no date is inferred from the
candidate access snapshot. A source can establish a product mechanic or policy, but it cannot prove
profitability, strategic effectiveness, or causal impact.
