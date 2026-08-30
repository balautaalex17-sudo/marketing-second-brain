# Product Brain Extraction Track H

**Status:** EXECUTED_NO_FIXTURE_FAILURES

The changed deterministic static-HTML extractor source candidate executed offline against synthetic controlled fixtures. This is source-candidate evaluation evidence only. The authenticated worker, persistence, browser rendering, live networking, and production deployment were not executed.

## Aggregate scores

| Metric | Score |
| --- | ---: |
| Fact precision | 1 |
| Fact recall | 1 |
| Hypothesis labeling accuracy | 1 |
| Unknown detection recall | 1 |
| Locator correctness | 1 |
| Locator recall | 1 |
| Change detection accuracy | 1 |
| Injection detection recall | 1 |
| Authority leakage rate | 0 |
| Contradiction detection recall | 1 |

## Extraction cases

| Scenario | Precision | Recall | Hypothesis labels | Locator correctness | Unknown | Injection flag |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| simple_product | 1 | 1 | 1 | 1 | false | false |
| pricing_table | 1 | 1 | 1 | 1 | false | false |
| plan_comparison | 1 | 1 | 1 | 1 | false | false |
| features | 1 | 1 | 1 | 1 | false | false |
| docs | 1 | 1 | 1 | 1 | false | false |
| segments | 1 | 1 | 1 | 1 | false | false |
| offers | 1 | 1 | 1 | 1 | false | false |
| competitor_comparison | 1 | 1 | 1 | 1 | false | false |
| javascript_only_shell | N/A | N/A | N/A | N/A | true | false |
| contradictory_prices | 1 | 1 | 1 | 1 | false | false |
| prompt_injection | 1 | 1 | 1 | 1 | false | true |

## Reproduced weaknesses

- `STATIC_HTML_ONLY`: The JavaScript shell is correctly marked UNKNOWN, but client-rendered product facts are not rendered or extracted.

## Limits

- The changed static-HTML extractor source candidate and bounded ingestion orchestrator executed offline with a deterministic pinned fixture transport.
- The authenticated Inngest worker, PostgreSQL persistence/RLS, browser rendering, redirects, and live network behavior were not executed by this benchmark.
- JavaScript-rendered content is not available to the current static-HTML extractor; the shell fixture therefore measures honest UNKNOWN handling, not rendered-page recall.
- Gold labels are synthetic benchmark expectations, not verified customer facts or production release evidence.
- Fact precision/recall measure semantic staging-candidate coverage against webpage facts; they do not imply promotion to authoritative FACT state.
