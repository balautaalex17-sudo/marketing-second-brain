# Lane A Official Platform Core Candidate

`0.2.0-candidate.1` is a reference-only, offline candidate. It is not a production
import, live platform integration, evaluation result, or release approval.

## Included sub-packs

| Sub-pack | Scope | Canonical location | State |
| --- | --- | --- | --- |
| A0 | Cross-platform measurement vocabulary and safety boundaries | [a0](./a0/) | Passed candidate sub-pack. |
| A1 | Google Ads, Ads API, GA4, Tag Manager, Search, Merchant, and YouTube mechanics | [a1](./a1/) | Passed candidate sub-pack; human release gates remain. |

Each sub-pack has deterministic JSONL, matching CSV exports, and its own hashed manifest.
Artifacts are separately validated because a platform mapping must retain A0's stable vocabulary
instead of silently changing it. The A1 bundle references, rather than copies, A0 source versions
for enhanced conversions for web, GA4 Measurement Protocol, GA4 attribution, and Google Ads
offline-conversion limits.

A1's 84 direct official sources are a documented evidence-quality exception to the 25–35 planning
target. Its 160-row atomic matrix preserves one current, exact claim/evidence/source/locator chain
per mandatory mechanic across Google Ads, Ads API, GA4, Tag Manager, Search, Merchant, and YouTube.
Consolidating those records would falsely mark independently checkable requirements complete. The
candidate remains reference-only and pending human review.

All sources are `REFERENCE_ONLY`: the candidate stores metadata and original summaries, not source
text, excerpts, embeddings, fine-tuning material, redistribution rights, or commercial source reuse.
Every volatile source must be rechecked before consequential use.

## Release boundary

No production knowledge-table import is authorized. Human rights/legal and relevant platform-domain
reviews, release-owner approval, local database parity, and authorized live evaluation remain open.
