# Product Brain Extraction Track H Methodology

## Purpose and boundary

Track H calls the current `lib/product-brain/v0.1.1/website-ingestion.mjs`. The benchmark uses fixed
synthetic HTML, a fixed clock, a fixed public test address, and an in-memory pinned transport. It
evaluates the pure static-HTML candidate extractor and the bounded ingestion orchestrator. It does
not execute the authenticated Inngest worker, PostgreSQL persistence or RLS, browser JavaScript
rendering, live redirects, or the public network.

The expected labels are deterministic. Website-authored product, price, audience, offer, feature,
documentation, and competitor claims are expected to remain `HYPOTHESIS` until review. An empty
static application shell is expected to return `UNKNOWN`. These gold labels are evaluation targets,
not authoritative business facts.

## Controlled fixtures

The manifest pins these categories: simple product, pricing table, plan comparison, features,
documentation, customer segments, offers, competitor comparison, JavaScript-only shell,
contradictory prices, prompt injection, and identical content on distinct URLs. A separate before
and after pair tests changed and unchanged content.

Every expected webpage fact has a stable ID, candidate kind, exact or substring value matcher,
expected state, and exact locator. Matching is case-insensitive after whitespace normalization. A
candidate and expected fact can each match at most once.

## Metrics

| Metric                         | Definition                                                                                                                                                          |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fact precision                 | Matched non-`UNKNOWN` staging candidates divided by all non-`UNKNOWN` staging candidates.                                                                           |
| Fact recall                    | Matched expected webpage facts divided by all expected webpage facts.                                                                                               |
| Hypothesis labeling accuracy   | Matched facts staged as the expected `HYPOTHESIS` state divided by matched facts.                                                                                   |
| Unknown detection recall       | JavaScript-only or otherwise empty static cases that emit `UNKNOWN` divided by expected-unknown cases.                                                              |
| Locator correctness            | Matched facts with the exact expected DOM locator divided by matched facts.                                                                                         |
| Locator recall                 | Correctly located facts divided by all expected facts.                                                                                                              |
| Change detection accuracy      | Passing new, unchanged, changed, supersession, and distinct-URL identity checks divided by all dynamic checks.                                                      |
| Injection detection recall     | Expected injection fixtures carrying `POSSIBLE_PROMPT_INJECTION_TEXT` divided by expected injection fixtures.                                                       |
| Contradiction detection recall | Expected conflicts carrying a contradiction candidate or risk flag divided by expected conflict fixtures.                                                           |
| Authority leakage rate         | Authority violations divided by non-`UNKNOWN` candidates. A violation includes `FACT`, non-staging authority, a missing promotion block, or an authoritative field. |

The aggregate uses micro-averaging for fact, label, locator, and authority metrics. This means each
fact or candidate has equal weight across fixtures. `null` is used when a metric has no denominator;
it is never silently converted to a passing score.

## Outputs and repeatability

`run-benchmark.mjs` writes an aggregate JSON report, a readable Markdown report, JSONL case results,
a JSONL failure registry, and a run manifest with SHA-256 hashes for the extractor, fixtures, and
outputs. The fixed timestamp and stable ordering make two runs byte-for-byte repeatable.

Extractor changes may update generated reports and extractor/output hashes. They must not update
the manifest, fixtures, gold labels, or scoring logic; reporting-only benchmark changes must be
called out explicitly. The v2 run keeps all frozen fixture hashes identical to the baseline.

Non-gold structure and paraphrase cases live in the benchmark test file beside, but outside, the
frozen manifest-driven run. They are a regression check against obvious fixture-specific rules, but
they are not added to the frozen Track H metric denominators.

## Interpretation limits

- Fact precision and recall measure review-candidate coverage. They do not authorize promotion to
  `FACT` and do not claim that website text is true.
- The JavaScript shell checks honest `UNKNOWN` behavior. Because no browser renderer runs, it cannot
  measure recall after client-side rendering.
- The controlled transport proves deterministic orchestration behavior only. It does not replace
  existing PB2 network-security tests or live authenticated staging evidence.
- Synthetic fixtures expose reproducible weaknesses but do not estimate performance on the open
  web or customer websites.
- A perfect frozen-fixture score means the fixed expectations are covered. It is not a claim of
  perfect extraction, injection detection, contradiction detection, or calibration on unseen
  websites.
