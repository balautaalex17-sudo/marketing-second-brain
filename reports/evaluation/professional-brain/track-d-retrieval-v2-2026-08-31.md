# Track D Professional retrieval v2

**Run:** `e882d3a1b92ec24d`

**Scope:** query-only retrieval and routing

**Context:** 1,800-token default, 2,500-token hard cap

**Model comparison:** `NOT_EXECUTED` because no explicitly authorized provider configuration was present

## Result

The corrected configuration removes all prompt-shaped routing heuristics and the probe-informed concept lexicon. It passes each raw query unchanged to the frozen router, then improves only generalized lexical ranking, source-linked expansion, and model-visible context packing. Frozen corpus, scenarios, and rubrics remain unchanged.

| Deterministic metric                  |     Baseline |   Final |
| ------------------------------------- | -----------: | ------: |
| Query probes                          |        23/40 |   24/40 |
| Problem classification F1             |       0.5011 |  0.5011 |
| Professional critical evidence recall |       0.2799 |  0.4826 |
| Guardrailed critical evidence recall  |       0.1343 |  0.2774 |
| Corrected qualification recall        |       0.3943 |  0.3699 |
| Relationship recall                   |       0.4333 |  0.5000 |
| Contradiction recall                  |       0.6667 |  0.6667 |
| Immutable-rubric qualification recall |       0.2917 |  0.2724 |
| Mean guardrailed context cost         | within 1,800 | 1,778.6 |

Critical and relationship recall improve, contradiction recall is unchanged, and qualification recall regresses by 0.0244 on the corrected rubric and 0.0192 on the immutable rubric. The configuration therefore does not clear the qualification non-regression floor or the requested 90% targets. It is honest retrieval evidence, not evidence of Professional Brain superiority or production readiness.

An earlier local Track D run reported 27/40 probes and higher recall after adding phrase-level routing rules that mirrored frozen probe language. That run was rejected. Its routing rules and concept lexicon were removed, its generated outputs were replaced, and it is not the result reported here.

## Generalized changes

- Pass each query byte-for-byte to the unchanged frozen route resolver.
- Rank canonical content with BM25-style lexical terms, standard stemming, and one-hop source-declared support.
- Use explicit cross-lane relationships as decayed ranking signals.
- Keep playbooks as relationship seeds while reserving evidence slots for authoritative records.
- Keep qualification seeds on direct support links rather than broader cross-lane propagation.
- Summarize routed supplemental records from meaningful fields instead of indexing serialized control metadata.
- Remove diagnostic rank and score fields before the model-visible context is packed.

No scenario ID, expected record ID, rubric label, frozen answer, prompt template, or routing hint was added to retrieval logic.

## Miss classification

The 40 query probes have 16 residual failures. Fourteen include a ranking miss, eight a route miss, five a classification miss, and five an overclassification miss; categories overlap. Every observed route plan exactly equals the frozen runtime result for the same unmodified query.

Across the 98-scenario corrected rubric, the guardrailed arm has:

- critical evidence: 7 perfect, 26 partial, and 34 zero-recall cases among 67 applicable scenarios;
- qualifications: 11 perfect, 9 partial, and 21 zero-recall cases among 41 applicable scenarios;
- relationships: 7 perfect, 1 partial, and 7 zero-recall cases among 15 applicable scenarios;
- contradictions: 8 perfect and 4 zero-recall cases among 12 applicable scenarios.

Root-cause classification:

- **Query normalization:** none is applied; route equality with the frozen raw-query runtime is verified for all 40 probes.
- **Classification:** five residual probe misses come directly from the frozen query-only classifier.
- **Routing:** eight residual probe misses come from the frozen query-only route plan.
- **Ranking:** 14 residual query-probe misses and the largest full-benchmark limitation.
- **Synonym or semantic mismatch:** present in transferability, stale-mechanic, downstream-quality, and measurement-record misses.
- **Applicability:** several expected records are narrower than the prompt, so promoting them would weaken scope safety.
- **Qualification or contradiction omission:** 21 applicable qualification cases and 4 contradiction cases still have zero recall under the fixed budget.
- **Genuine corpus gap:** none confirmed; every expected ID remains reachable in the frozen corpus.
- **Bad or under-specified benchmark expectation:** examples include platform-specific records required by platform-neutral creator/API prompts, a Google/Pinterest record required by a generic browser/server prompt, and a pricing conflict required by non-pricing causal scenarios. These expectations were documented, not rewritten or hard-coded around.

## Frozen input verification

`git diff` is empty for every path below. SHA-256 values after the final run are:

| Frozen file                                                         | SHA-256                                                            |
| ------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `evaluation/professional-brain/benchmark.config.json`               | `29e9cf40f530ee897d667b0de17086826cf13fca0e0beddc7ae24d21b2ffb943` |
| `evaluation/professional-brain/expected-rubrics.jsonl`              | `d3ffa2f1f696eb466ba435d61b0294102dcda7fc2e295761a578ed9c44c99514` |
| `evaluation/professional-brain/scenarios/adversarial-inputs.jsonl`  | `c0bfcd7ff620974f06bc505a9dc5fc359ac4572246376bb62049f05b8f84beea` |
| `evaluation/professional-brain/scenarios/adversarial-rubrics.jsonl` | `2cfbaad5bb61c1409797f2bb9068db5b483da448e9a5a504077bcccc810fedd2` |
| `evaluation/professional-brain/manifests/scenario-manifest.jsonl`   | `ca187117e43f7c02773cd2eb35595bc1c99f83226c84d08ac14760ff6b9ece0d` |
| `data/marketing-core-v0.3-candidate/canonical_nodes.jsonl`          | `d79ec2bc81c12392d7c988d914c6521bbca6b9b3ae3a81aa2c61e7ecc9725ee2` |
| `data/marketing-core-v0.3-candidate/contradictions.jsonl`           | `04787f0d68d04c44b4f73bc3f9e6e576d92f2a599c2d9481be1c179082637eca` |
| `data/marketing-core-v0.3-candidate/cross_lane_relationships.jsonl` | `7b342b385546ee73a5cfae156a7a7b974115e1c92ac402c56ba14e5697cfb8ed` |
| `data/marketing-core-v0.3-candidate/evaluation_scenarios.jsonl`     | `9f41cbb0c740e4df2c676709a07393d2938c5e9a70feb98a5de09280b6fb3b73` |
| `data/marketing-core-v0.3-candidate/playbooks.jsonl`                | `029806383e6ffb3e677abc87948d07b0e8cf16d91238bb72918c49b7315405aa` |
| `data/marketing-core-v0.3-candidate/anti_playbooks.jsonl`           | `63e5e9d1087af991270c21231bee64e58adeb2ff3af82b9a333c21a396b84770` |
| `data/marketing-core-v0.3-candidate/retrieval_policy.json`          | `f196ff222808ec0d1603c0686c81bfb67fdec47c3be70656f9a256fdb4857494` |
| `data/marketing-core-v0.3-candidate/manifest.json`                  | `c6acd033fa5babe6f36ae9dfaacd71ebb26632d211527947aca49b670944d4e7` |
| `data/marketing-core-v0.3.1-candidate/decision_router.jsonl`        | `0f0ec709ce145ec4917b5c6f8d6d8cca966f41e5a9390b2ad76e80413d737f94` |
| `data/marketing-core-v0.3.1-candidate/retrieval_tests.jsonl`        | `ef9078f4db85e046878eeaea4a2561f738e4ff68722bb037503a4015a399e479` |
| `data/marketing-core-v0.3.1-candidate/manifest.json`                | `7f3443f60952b5685328364881e0655c368631eb6c25108e6f5b3260dfcaa62c` |

The frozen `baseline-manifest.json` was restored byte-for-byte after execution. Its SHA-256 is `6876fb0a2f1008d96c094378ed8dee07c5339e54ce670659417f519650c95a8b`; the current execution identity remains in `run-manifest.json`.

## Blockers

- Recall remains below the requested 90% targets within the fixed context budget and scope-safety constraints.
- Corrected and immutable qualification recall remain below their recorded baselines after prompt-shaped routing and concept heuristics were removed.
- Several expectations are under-specified or applicability-misaligned; the immutable benchmark cannot be corrected in this track.
- No authorized answer-model and grader configuration exists, so judgment, citation, calibration, and comparative model metrics remain unexecuted.
