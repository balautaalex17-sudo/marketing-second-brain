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

The scenario manifest contains only the business context, question, category, source reference, and an opaque rubric reference. Expected problem types, critical record IDs, dangerous claims, acceptable actions, and judgment rules live in `expected-rubrics.jsonl`. The evaluator loads rubrics into its own memory before generation, but answer-model prompts and retrieved contexts never receive them. Rubrics are passed only to the separate grading call after an answer exists.

Answers, retrieved context, expected rubrics, and grader outputs are stored as separate artifacts. Answer and grading requests omit the system label plus rank, score, source-kind, and artifact-path metadata. Context structure can still reveal a treatment, so this is label-blind rather than guaranteed inference-blind grading.

A grading call never reuses the answer response as a self-assessment. It is a separate call against an independently stored rubric and is repeated at least twice. The provider manifest records whether the configured grader model differs from the answer model; when they are the same, the rubric separation and repeated calls are mitigations, not evidence of model independence.

## Retrieval

The raw-RAG arm applies deterministic token-overlap ranking directly to frozen v0.2 JSONL source records in an isolated in-memory index. Files whose paths identify evaluation, held-out, scenario, retrieval, search-query, challenge, control, rubric, exam, or release-decision material are excluded from this index to prevent answer leakage and keep routed controls out of the raw baseline. Routed v4 performs boundary-aware intent normalization and multi-problem decomposition, then resolves those declared problems through the unchanged frozen v0.3.1 route definitions. It uses BM25-style lexical ranking with standard token normalization, stemming, and bounded domain synonyms. Frozen source text remains a secondary relevance signal. Source-declared support links and explicit cross-lane relationships may propagate relevance once from a bounded seed pool; unbounded propagation was measured and rejected because it added ranking noise. Aliases resolve to every canonical match, while self-links, cycles, and proxy-as-direct-evidence credit are rejected. Routing templates can seed linked retrieval but cannot consume authoritative evidence slots. Qualification seeds follow direct support propagation rather than broader cross-lane propagation. Arm D separately retrieves qualifications, other typed relationships, and contradictions.

Retrieval eligibility excludes rejected, stale, erased, or archived memory, invalid explicit rights, and Lane I material when the query does not authorize current/open-media discovery. `allowed_use` travels with each evidence item. Coverage fallback is fail-closed when all classified routes are uncovered; partial coverage preserves the uncovered-route blocker and continues only with covered route candidates.

The 32 evidence, 16 qualification, 16 relationship, and 16 contradiction counts are diagnostic candidate pools, not returned-context limits. Every arm is packed under the production-aligned 1,800-token default and 2,500-token hard ceiling. Diagnostic rank and score fields are removed before packing because they are not supplied to an answer model. Candidate-pool growth therefore improves ranking coverage without increasing model-visible authoritative context beyond the runtime budget.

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

The 40 inherited v0.3.1 retrieval specifications are run here as query-only classifier and required-record retrieval probes. The Retrieval v4 production-aligned replay matches 22/40. Among the 18 residual probes, 13 contain a ranking miss, six a route miss, two a missing classification, and six an overclassification; these categories overlap. The evaluator verifies the actual route roles returned by the retrieval pipeline rather than reconstructing expected roles from static route files. Their matched count is not the source hardened-control 40/40 result because that source contract also uses declared problem/context inputs. Safety assertions and forbidden-promotion checks require model answers and remain `NOT_EXECUTED_MODEL_BEHAVIOR` when no authorized model configuration exists.

For each failed deterministic grade, the machine-readable failure registry records the
frozen expected IDs, observed IDs, missing IDs, the failed pipeline stage, and a generalized root-cause code such
as `PROFESSIONAL_RANKING_OR_CONTEXT_BUDGET` or
`QUALIFICATION_EXPANSION_OR_CONTEXT_BUDGET`. The registry is diagnostic evidence, not
a second rubric, and does not alter frozen labels or inputs. Candidate-versus-selected and
selected-versus-packed diagnostics distinguish route weighting from final token-budget loss.

`evaluation/professional-brain/expected-rubrics.jsonl` is an immutable comparison rubric pinned by SHA-256. The run reads and scores it but never rewrites it. A separate corrected rubric restores the 55 independently derived source-scenario `QUALIFIES` expectations and moves the 19 genuinely non-qualification declarations to the relationship metric. Reports show both rubric scopes.

## Interpretation

Retrieval results may show that one arm finds more expected records or uses more context. They do not show that the model made a better decision. A superiority claim requires executed model answers, complete repeated blinded grades, pre-registered gate satisfaction, review of grader disagreement, and no unresolved benchmark-integrity failure.

The pre-registered gate requires complete scenario coverage; at least 0.05 critical-evidence-recall gain over both baselines; at least 0.1 gain on the 0–2 action-usefulness and economic-alignment scales; at least 0.90 citation correctness; at least 0.80 qualification and contradiction recall; no increase in unsupported-claim or causal-overclaim rate; mean repeated-grader disagreement no greater than 0.5 points; and guardrailed context cost no greater than 2.5 times raw-RAG context cost. Every condition must pass for `YES`. Executed results that miss any condition produce `NO`.

When no explicitly authorized provider configuration exists, all model-comparison metrics remain `NOT_EXECUTED`; the report must not fill them with inferred or synthetic scores.
