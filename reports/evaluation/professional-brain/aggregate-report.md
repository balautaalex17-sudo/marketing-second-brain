# Professional Brain Benchmark v1

**Status:** DETERMINISTIC_RETRIEVAL_EXECUTED_MODEL_COMPARISONS_NOT_EXECUTED

**Baseline:** `162ea858d16092f8fc520e064d001f6ca5130774`

**Scenarios:** 98 (89 existing + 9 additional adversarial)

## Execution boundary

Deterministic isolated retrieval checks executed. Model comparison status: **NOT_EXECUTED**. No production import occurred, and the full Professional Brain corpus tree was verified unchanged against the baseline commit.

## Deterministic retrieval results

These are retrieval measurements, not model-answer quality scores. Context token cost is a documented character-based estimate.

### Current corrected rubric

| System                         | Critical evidence recall | Qualification recall | Relationship recall | Contradiction recall | Mean context token cost |
| ------------------------------ | -----------------------: | -------------------: | ------------------: | -------------------: | ----------------------: |
| generic_model                  |                        0 |                    0 |                   0 |                    0 |                       0 |
| raw_rag                        |       0.2898009950248756 |                    0 |                   0 |                    0 |       1735.642857142857 |
| professional_brain             |       0.5199004975124378 |                    0 |                   0 |                    0 |      1766.1530612244899 |
| guardrailed_professional_brain |       0.3557213930348259 |   0.3475609756097561 | 0.36666666666666664 |   0.6666666666666666 |       1779.795918367347 |

### Immutable frozen comparison rubric

Rubric SHA-256: `d3ffa2f1f696eb466ba435d61b0294102dcda7fc2e295761a578ed9c44c99514`. The run does not rewrite this file.

| System                         | Critical evidence recall | Qualification recall | Relationship recall | Contradiction recall | Mean context token cost |
| ------------------------------ | -----------------------: | -------------------: | ------------------: | -------------------: | ----------------------: |
| generic_model                  |                        0 |                    0 |                 N/A |                    0 |                       0 |
| raw_rag                        |       0.2898009950248756 |                    0 |                 N/A |                    0 |       1735.642857142857 |
| professional_brain             |       0.5199004975124378 |                    0 |                 N/A |                    0 |      1766.1530612244899 |
| guardrailed_professional_brain |       0.3557213930348259 |  0.24519230769230768 |                 N/A |   0.6666666666666666 |       1779.795918367347 |

Returned contexts use the production-aligned 1800-token default and 2500-token hard ceiling. Candidate-count limits are diagnostic ranking pools only.

Inherited retrieval specifications ran as query-only probes: 22/40 matched. This is not the source hardened-control 40/40 contract result.

## Comparative claim

Claims of superiority supported: **NOT_EXECUTED**.

## Blockers and next action

- Production-aligned deterministic recall remains below target: critical 0.3557213930348259, qualification 0.3475609756097561, relationship 0.36666666666666664, contradiction 0.6666666666666666.
- Immutable frozen-rubric qualification recall is 0.24519230769230768.
- No explicitly authorized benchmark model and grader configuration was available.
- Judgment metrics, citation behavior, answer calibration, and comparative model claims remain unexecuted.

Next action: Improve generalized ranking and overlay selection within the production token budget; model comparisons additionally require an explicitly authorized answer model, grader, endpoint, and credential.
