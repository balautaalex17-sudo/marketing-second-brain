# Professional Brain Benchmark v1

**Status:** DETERMINISTIC_RETRIEVAL_EXECUTED_MODEL_COMPARISONS_NOT_EXECUTED

**Baseline:** `162ea858d16092f8fc520e064d001f6ca5130774`

**Scenarios:** 98 (89 existing + 9 additional adversarial)

## Execution boundary

Deterministic isolated retrieval checks executed. Model comparison status: **NOT_EXECUTED**. No production import occurred, and the full Professional Brain corpus tree was verified unchanged against the baseline commit.

## Deterministic retrieval results

These are retrieval measurements, not model-answer quality scores. Context token cost is a documented character-based estimate.

| System                         | Critical evidence recall | Qualification recall | Contradiction recall | Mean context token cost |
| ------------------------------ | -----------------------: | -------------------: | -------------------: | ----------------------: |
| generic_model                  |                        0 |                    0 |                    0 |                       0 |
| raw_rag                        |       0.3656716417910447 |                    0 |                    0 |       4469.367346938776 |
| professional_brain             |      0.36691542288557216 |                    0 |                    0 |      3178.6530612244896 |
| guardrailed_professional_brain |      0.36691542288557216 |  0.23557692307692304 |   0.6666666666666666 |       4223.877551020408 |

Inherited retrieval specifications ran as query-only probes: 15/40 matched. This is not the source hardened-control 40/40 contract result.

## Comparative claim

Claims of superiority supported: **NOT_EXECUTED**.

## Blockers and next action

- No explicitly authorized benchmark model and grader configuration was available.
- Judgment metrics, citation behavior, answer calibration, and comparative model claims remain unexecuted.

Next action: Provide an explicitly authorized answer model, grader configuration, endpoint, and credential, then rerun evaluation/professional-brain/run.mjs.
