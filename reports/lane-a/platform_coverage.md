# Lane A Platform Coverage

Candidate version: `0.2.0-candidate.1`
State: `CANDIDATE / IN_PROGRESS`

| Platform area | A1 coverage | Kept separate |
| --- | --- | --- |
| Google Ads | Account/campaign hierarchy, campaign/objective types, bidding/budgets, conversion action/goal states, enhanced conversion, targeting, creative, experiments, consent, and YouTube formats. | Modeled/reporting values are not observed conversions, profitability, or incrementality. |
| Google Ads API | Authentication, developer token, account access, GAQL, batch jobs, quotas, lifecycle, changes, and offline-upload limitation. | API access or a token is not authority for every customer account. |
| GA4 / Tag Manager | Events, ecommerce, key events, user properties, protocol, attribution, DebugView, cross-domain/internal traffic, retention, audiences, export, and container routing. | GA4 event/key-event labels are not business outcomes by default. Server-side tagging does not bypass consent. |
| Search / Search Console | Crawl/render/index, canonical/robots-meta, sitemaps, structured data, CWV, spam/manual actions, internationalization, and performance reports. | Implementation is not an indexing, rich-result, ranking, traffic, or recovery guarantee. |
| Merchant Center / Merchant API | Product feeds/data, product input, availability, shipping/returns, free listings, Shopping, promotions, and status/disapproval boundaries. | Submitted input or enabled free listings are not product approval, visibility, or sales evidence. |
| YouTube Data / Analytics | OAuth/API-key boundaries, publishing, metadata, Analytics reports, copyright/music, and content suitability. | Publication capability is not copyright permission; suitability controls are not a universal brand-safety guarantee. |

Eight A1 mappings reference A0's stable canonical IDs only conditionally. Generic Google Ads reported
conversions and GA4 key events have no event target until a configured business mapping exists; GA4
attribution credit maps only to A0 Analytics attribution, not Purchase or incrementality. No production
connector, import, metric rollup, or live evaluation is included. A fixed 160-topic atomic matrix requires
one exact claim/evidence/source/locator chain for each covered mechanic; aggregate coverage labels are rejected.
