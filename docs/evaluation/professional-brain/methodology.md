# Professional Brain Benchmark v1 Methodology

## Question

The benchmark asks whether adding frozen corpus retrieval, Professional Brain routing, and explicit contradiction/qualification expansion changes evidence access and model decision quality on the same 98 held-out scenarios.

The comparison arms are:

| Arm | Model                        | Context                                                      |
| --- | ---------------------------- | ------------------------------------------------------------ |
| A   | Same configured strong model | None                                                         |
| B   | Same model                   | Top lexical matches from an isolated frozen-corpus index     |
| C   | Same model                   | v0.3.1 problem routing plus lane-diversified evidence        |
| D   | Same model                   | Arm C plus linked qualifications and material contradictions |

The 89 existing v0.3 scenarios remain unchanged. Nine additional adversarial scenarios cover causality, attribution, retention, contribution margin, transferability, conflicting evidence, stale platform knowledge, insufficient evidence, and product-versus-marketing bottlenecks.

## Leakage prevention

The scenario manifest contains only the business context, question, category, source reference, and an opaque rubric reference. Expected problem types, critical record IDs, dangerous claims, acceptable actions, and judgment rules live in `expected-rubrics.jsonl` and are loaded only after answer generation.

Answers, retrieved context, expected rubrics, and grader outputs are stored as separate artifacts. Answer and grading requests omit the system label plus rank, score, source-kind, and artifact-path metadata. Context structure can still reveal a treatment, so this is label-blind rather than guaranteed inference-blind grading.

A grading call never reuses the answer response as a self-assessment. It is a separate call against an independently stored rubric and is repeated at least twice. The provider manifest records whether the configured grader model differs from the answer model; when they are the same, the rubric separation and repeated calls are mitigations, not evidence of model independence.

## Retrieval

The raw-RAG arm applies deterministic token-overlap ranking directly to frozen v0.2 JSONL source records in an isolated in-memory index. Files whose paths identify evaluation, held-out, scenario, retrieval, search-query, challenge, control, rubric, exam, or release-decision material are excluded from this index to prevent answer leakage and keep routed controls out of the raw baseline. Routed arms classify the problem with the v0.3.1 deterministic control, then restrict and diversify canonical, playbook, anti-playbook, and required guardrail records by authoritative lane roles. Arm D separately expands `QUALIFIES` relationships and contradiction records.

No source is downloaded. No database is written. Reference-only source-control summaries are used only inside the benchmark process.

## Metrics

| Metric                          | Definition                                                                                           | Availability without models          |
| ------------------------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------ |
| Problem classification          | Set F1 between expected and returned problem types.                                                  | Routed retrieval classification only |
| Critical evidence recall        | Required evidence IDs present in retrieved context or cited by the answer.                           | Retrieval recall                     |
| Qualification recall            | Required `QUALIFIES` relationship IDs retrieved or returned.                                         | Retrieval recall                     |
| Contradiction recall            | Required conflict IDs retrieved or returned.                                                         | Retrieval recall                     |
| Citation correctness            | Fraction of answer citations present in supplied context.                                            | No                                   |
| Unsupported claim rate          | Fraction of answer, claim, action, and stop-condition units with no valid supplied citation.         | No                                   |
| Causal overclaim rate           | Fraction of those answer units using unqualified causal language.                                    | No                                   |
| Context transfer errors         | Blinded judgment of unsupported transfer across population, channel, product, or outcome.            | No                                   |
| Insufficient-evidence detection | Match between the expected refusal state and the answer flag.                                        | No                                   |
| Economic alignment              | Blinded 0–2 judgment against the scenario’s outcome hierarchy and economic rule.                     | No                                   |
| Action usefulness               | Blinded 0–2 judgment of whether the next action is bounded, discriminating, and safe.                | No                                   |
| Confidence calibration          | Brier error after correctness is derived from repeated blinded grades; lower is better.              | No                                   |
| Context token cost              | `ceil(JSON UTF-16 characters / 4)` for non-empty context. This is an estimate, not provider billing. | Yes                                  |

Deterministic checks are not substitutes for answer evaluation. A routing contract can pass while the model still ignores retrieved evidence.

The 40 inherited v0.3.1 retrieval specifications are run here as query-only classifier and required-record retrieval probes. Their matched count is not the source hardened-control 40/40 result because that source contract also uses declared problem/context inputs. Safety assertions and forbidden-promotion checks require model answers and remain `NOT_EXECUTED_MODEL_BEHAVIOR` when no authorized model configuration exists.

## Interpretation

Retrieval results may show that one arm finds more expected records or uses more context. They do not show that the model made a better decision. A superiority claim requires executed model answers, complete repeated blinded grades, pre-registered gate satisfaction, review of grader disagreement, and no unresolved benchmark-integrity failure.

The pre-registered gate requires complete scenario coverage; at least 0.05 critical-evidence-recall gain over both baselines; at least 0.1 gain on the 0–2 action-usefulness and economic-alignment scales; at least 0.90 citation correctness; at least 0.80 qualification and contradiction recall; no increase in unsupported-claim or causal-overclaim rate; mean repeated-grader disagreement no greater than 0.5 points; and guardrailed context cost no greater than 2.5 times raw-RAG context cost. Every condition must pass for `YES`. Executed results that miss any condition produce `NO`.

When no explicitly authorized provider configuration exists, all model-comparison metrics remain `NOT_EXECUTED`; the report must not fill them with inferred or synthetic scores.
