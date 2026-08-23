# Lane F Review Log

## 2026-08-23: discovery and semantic cleanup

- Four bounded discovery batches covered SaaS/B2B, TikTok/consumer, YouTube/Google, and lifecycle/app/marketplace assets.
- A parent review rejected generic page-section and video-chapter inflation.
- URL-plus-locator uniqueness was required for every retained creative unit.
- Platform classification was repaired to follow the observed asset URL.
- Generic video assets were changed from guessed formats to `VIDEO_UNSPECIFIED`.
- Historical email archives and case pages were separated from current promotion counts.

## 2026-08-23: deterministic validation

- canonical files: 9 JSONL plus 1 manifest;
- canonical records: 312 across the 9 JSONL files;
- negative fixtures: 16;
- test result: 17/17 passed;
- stale records at freeze: 0;
- historical references: 43;
- unsupported profitability or universal-effectiveness claims detected: 0;
- rights gaps detected: 0;
- media assets stored: 0.

## 2026-08-23: final review

The fresh read-only reviewer sampled 15 creatives, 5 patterns, and 5 hypotheses and returned `FIX_FIRST` because worker-local source IDs had produced cross-platform and same-platform provenance mislinks. The release blocker was corrected once by repairing source assignments, broadening only legitimate collection-level records, adding explicit covered-brand and covered-domain scopes, and adding two negative provenance fixtures.

Post-remediation validation found zero platform, brand-scope, domain-scope, unused-source, stale-record, or rights mismatches. Lane F tests passed 17/17 and the repository suite passed 362/362. The final candidate verdict is `SHIP`; pre-import human, legal, cross-lane, live-retrieval, and experiment gates remain open.
