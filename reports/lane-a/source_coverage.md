# Lane A A0 Source Coverage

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
