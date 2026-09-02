# Track A: Professional Retrieval v4

Run date: 2026-09-02 (deterministic effective date: 2026-08-30)  
Baseline run: `55fb...` (pre-v4 retrieval)  
Current run: `b2a72a8cb8811a75`  
Scenario denominator: 98 (89 existing + 9 adversarial)

## Result

Retrieval v4 is a measurable but limited improvement. It raises production-aligned
guardrailed critical-evidence recall from 30.22% to 31.09% and qualification recall
from 36.99% to 40.04%. This remains well below the benchmark's 80% qualification and
critical-evidence targets. Relationship and contradiction recall did not move.

| Corrected-rubric metric                     |              Before |               After | Denominator |
| ------------------------------------------- | ------------------: | ------------------: | ----------: |
| Raw RAG critical evidence recall            |  0.2898009950248756 |  0.2898009950248756 |          98 |
| Professional Brain critical evidence recall | 0.48258706467661694 |  0.4950248756218906 |          98 |
| Guardrailed critical evidence recall        | 0.30223880597014924 | 0.31094527363184077 |          98 |
| Guardrailed qualification recall            | 0.36991869918699183 |  0.4004065040650406 |          98 |
| Guardrailed relationship recall             |  0.5666666666666667 |  0.5666666666666667 |          98 |
| Guardrailed contradiction recall            |  0.6666666666666666 |  0.6666666666666666 |          98 |

The immutable frozen-rubric guardrailed qualification recall is 0.2964743589743589
(the corrected rubric is the primary diagnostic view). Mean guardrailed context cost is
1,779.8673469387754 estimated tokens, under the 2,500-token hard ceiling.

The inherited query-only retrieval probes remain 25/40 matched. The 15 residual
probes contain 13 ranking, 8 route, 5 classification, and 5 overclassification
mismatches; categories overlap. The frozen router and all frozen corpus/scenario/rubric
inputs remain unchanged.

## Generalized changes

- Added a bounded marketing-language alias signal to lexical retrieval (for example,
  ROAS/attribution and retention/churn), without scenario IDs or prompt-specific rules.
- Added a lower-weight signal from source-linked locator text so terse canonical records
  are not invisible when their source metadata contains the relevant wording.
- Added evidence-strength and causal-strength as small tie-break signals. Lexical
  relevance remains dominant, and rights/applicability/no-authority gates are untouched.
- Removed empty diagnostic fields (including rank and score) before model-visible context
  packing, preserving the production token budget.
- Added expected/observed/missing IDs, stable root-cause codes, and reproduction status
  to every deterministic miss in `failure-registry.jsonl`.

## Verification

- `node --test tests/evaluation/professional-brain/benchmark.test.mjs` (15/15 passing)
- `node evaluation/professional-brain/run.mjs` (deterministic retrieval run completed)
- `node --check` on retrieval, scoring, and benchmark runner (pass)

No HIGH or CRITICAL defect was found. The remaining issue is retrieval coverage and
ranking quality, not an authority-boundary failure.

Model comparisons are **NOT_EXECUTED**. No authorized endpoint, API key, answer model,
or grader model was configured, so no answer-quality, citation, calibration, or
superiority claim is made.
