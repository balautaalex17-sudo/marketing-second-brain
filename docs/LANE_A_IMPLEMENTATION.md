# Lane A A0/A1 Implementation Record

## Scope and state

Candidate version: `0.2.0-candidate.1`
Sub-packs: `A0`, `A1`
State: `A0 PASSED`, `A1 PASSED`, `LANE A CANDIDATE/IN_PROGRESS`

A0 is a deterministic offline measurement foundation. It is deliberately not a platform connector,
database import, release approval, performance claim, or profitability model.

## Artifacts

The builder writes canonical JSONL and matching CSV files under
`data/marketing-core-v0.2-candidate/lane-a/a0/` for sources, official search queries, canonical
events, transports, attribution terms, privacy controls, claims, evidence, challenges, held-out
measurement scenarios, attribution scenarios, and retrieval tests.

`subpack_manifest.json` records SHA-256 hashes for the canonical JSONL artifacts. It is excluded
from its own content hash only because including it would make a self-reference cycle. CSV files
are deterministic convenience exports and are not content-hash inputs.

## Source and claim policy

All recorded documentation is official first-party documentation accessed on `2026-08-22`. Every
source is `REFERENCE_ONLY`: metadata and original summaries are allowed, while excerpts, full
text, embeddings, fine-tuning, redistribution, and commercial internal source reuse are disabled.
The claims are narrow mechanics statements with source-version-linked evidence and exact locators.
Source-linked qualification records restrict high-impact claims to their documented platform,
eligibility, identity, or interpretation boundary. No claim or qualification is approved.

Every source records a useful product-generation status rather than `UNKNOWN`. GA4 records are
labelled current unversioned GA4 documentation; other unversioned platform pages say so explicitly.
The Google Ads offline-conversions guide is separately marked as current version-rolling guidance
whose examples reference v25.

`published_or_updated_at` remains `null` only when the reviewed official page exposes no date; its
companion note says that the date is unavailable rather than inferred. The dated GA4 and Google Ads
sources retain the official page-footer date in both that field and the exact locator, while keeping
the mechanics section locator alongside it.

Official platform pages establish product mechanics, fields, API behavior, and platform-specific
rules. They do not establish universal strategic effectiveness, profitability, or causal impact.

The current Google Ads offline-conversions source is version-rolling documentation with examples
referencing v25. It records that, from `2026-06-15`, `UploadClickConversion` can fail for developer
tokens without qualifying prior upload activity and directs affected integrations to Data Manager
API. This candidate therefore treats legacy guidance or another token's history as insufficient
evidence of current availability.

## Rebuild and validate

```powershell
npm run lane-a:a0:build
npm run lane-a:validate
npm run test -- tests/unit/lane-a-marketing-core.test.ts
```

The validator rejects missing source versions or locators, rights expansion, approved claims,
unsupported references, false event merging, non-deterministic CSV output, drifted manifest hashes,
or a release state outside the candidate boundary.

## Release blockers

- No qualified measurement-domain review, rights/legal review, or release-owner approval is recorded.
- No platform mapping, live delivery, database import, or live retrieval evaluation has run.
- Later platform packs must preserve this vocabulary's non-equivalence links and must add current
  source-specific implementation evidence before any use.

## A1 — Google ecosystem

`A1` adds a separate Google-platform candidate under
[`data/marketing-core-v0.2-candidate/lane-a/a1/`](../data/marketing-core-v0.2-candidate/lane-a/a1/).
It contains 84 current official Google/YouTube source records, 197 narrow mechanics or policy claims,
matching evidence and qualification records, 31 completed traceable high-impact challenges, 20 held-out
scenarios, eight retrieval-test specifications, and a 160-topic atomic mandatory coverage matrix. It covers
Google Ads and Ads API, GA4, Tag Manager, Search/Search Console, Merchant Center/Merchant API, and
YouTube Ads/Data/Analytics.

The A1 builder writes deterministic JSONL/CSV artifacts and a separate SHA-256 manifest. The A1
coverage taxonomy is independently versioned as `A1_GOOGLE_COVERAGE_V2` with 160 ordered topics and
SHA-256 `2f223bf94ddb4c57aeb1902fd95452682637e2a2ce8f2b9617358618b38c23f2`; the manifest records
that pin. The A1 validator checks source rights, title/URL snapshots for mutable Help Center records, exact locators,
version/access status, visible-date snapshots or explicit unavailable notes, official query constraints,
deprecation/supersession links, A0 cross-pack event and attribution references, typed mapping targets,
the fixed atomic coverage taxonomy, reciprocal claim/evidence/source/locator chains, vendor labels,
generic A1 namespace/sub-pack ownership, full claim/evidence/qualification reciprocity, A0 locator
integrity, A1 and reused-A0 source/claim platform consistency, metric non-equivalence, safe-response coverage, counts,
and hashes. It references A0 source versions for enhanced conversions for web, GA4 Measurement Protocol
and attribution, and Google Ads offline-conversion limits instead of duplicating those records.

The 25–35 source range is a planning target. A1 records a bounded 84-source evidence-quality exception:
160 independently checkable mechanics require current first-party pages with exact locators, including
separate named bid strategies, conversion types, targeting controls, Search policy/technical mechanics,
Merchant local/pickup records, and YouTube audience dimensions. The alternative would have weakened
locators or falsely claimed aggregate coverage.

```powershell
npm run lane-a:a1:build
npm run lane-a:a1:validate
npm run test -- tests/unit/lane-a-a1-google.test.ts
```

All A1 claims remain `PENDING_HUMAN_REVIEW` and `REFERENCE_ONLY`. Vendor documentation supports
product mechanics and policies, not platform performance, profitability, strategic suitability, or
causal impact. Google Ads/GA4/YouTube/Search Console measures remain separately defined until an
explicit, reviewed mapping says otherwise. No live API call, platform upload, production import, or
evaluation is claimed.
