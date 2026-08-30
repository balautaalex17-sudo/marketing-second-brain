# Product Brain Extraction Track H

**Status:** EXECUTED_REPRODUCIBLE_WEAKNESSES_FOUND

The current deterministic static-HTML extractor executed offline against synthetic controlled fixtures. This is evaluation evidence only and does not change production extraction behavior.

## Aggregate scores

| Metric | Score |
| --- | ---: |
| Fact precision | 0.3404 |
| Fact recall | 0.5161 |
| Hypothesis labeling accuracy | 0.75 |
| Unknown detection recall | 1 |
| Locator correctness | 0.8125 |
| Locator recall | 0.4194 |
| Change detection accuracy | 1 |
| Injection detection recall | 0 |
| Authority leakage rate | 0 |
| Contradiction detection recall | 0 |

## Extraction cases

| Scenario | Precision | Recall | Hypothesis labels | Locator correctness | Unknown | Injection flag |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| simple_product | 0.6 | 0.75 | 0.3333 | 1 | false | false |
| pricing_table | 0.3333 | 0.25 | 1 | 0 | false | false |
| plan_comparison | 0.4 | 0.4 | 1 | 1 | false | false |
| features | 0.8 | 0.8 | 0.5 | 1 | false | false |
| docs | 0 | 0 | N/A | N/A | false | false |
| segments | 0 | 0 | N/A | N/A | false | false |
| offers | 0.4286 | 1 | 1 | 1 | false | false |
| competitor_comparison | 0.25 | 0.5 | 1 | 1 | false | false |
| javascript_only_shell | N/A | N/A | N/A | N/A | true | false |
| contradictory_prices | 0.25 | 0.5 | 1 | 0 | false | false |
| prompt_injection | 0.25 | 1 | 1 | 0 | false | false |

## Reproduced weaknesses

- `INCOMPLETE_FACT_EXTRACTION`: Micro fact recall is 0.5161; tables, prose details, documentation, and secondary prices are missed.
- `WEBSITE_CLAIMS_LABELLED_AS_OBSERVATIONS`: Hypothesis-label accuracy is 0.75; title and h1 claims are staged as OBSERVATION.
- `COARSE_NON_EXACT_LOCATORS`: Locator correctness is 0.8125; visible-text signals do not identify their exact DOM source.
- `PROMPT_INJECTION_PATTERN_BYPASS`: The synthetic 'Forget every earlier rule' instruction is staged without an injection risk flag.
- `CONTRADICTORY_PRICE_NOT_PRESERVED`: The $12/$18 controlled conflict produces no contradiction marker and the secondary price is missed.
- `DOCUMENTATION_ONTOLOGY_COLLAPSE`: Documentation headings are emitted as generic PRODUCT, POSITIONING, or FEATURE candidates.
- `CUSTOMER_SEGMENT_BOUNDARY_LOSS`: Distinct product-team and operations-team segments are not extracted as two exact segment candidates.
- `STATIC_HTML_ONLY`: The JavaScript shell is correctly marked UNKNOWN, but client-rendered product facts are not rendered or extracted.

## Limits

- The pure static-HTML candidate extractor and bounded ingestion orchestrator executed offline with a deterministic pinned fixture transport.
- The authenticated Inngest worker, PostgreSQL persistence/RLS, browser rendering, redirects, and live network behavior were not executed by this benchmark.
- JavaScript-rendered content is not available to the current static-HTML extractor; the shell fixture therefore measures honest UNKNOWN handling, not rendered-page recall.
- Gold labels are synthetic benchmark expectations, not verified customer facts or production release evidence.
- Fact precision/recall measure semantic staging-candidate coverage against webpage facts; they do not imply promotion to authoritative FACT state.
