# Lane A A0 Implementation Record

## Scope and state

Candidate version: `0.2.0-candidate.1`
Sub-pack: `A0`
State: `CANDIDATE/IN_PROGRESS`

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
