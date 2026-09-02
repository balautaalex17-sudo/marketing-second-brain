# Professional Brain Evaluation

The executable harness is documented in [the benchmark README](../../../evaluation/professional-brain/README.md). The full scoring and leakage-control rules are in [methodology.md](methodology.md).

Current reports are under [reports/evaluation/professional-brain](../../../reports/evaluation/professional-brain/aggregate-report.md). They distinguish deterministic retrieval evidence from unexecuted model comparisons.

## Retrieval v4 track

The 2026-09-02 Retrieval v4 cycle keeps the corpus, scenarios, rubrics, and frozen
router unchanged. It improves general retrieval signals in the isolated evaluator:

- normal marketing-language aliases provide a secondary lexical signal;
- source-linked locator text contributes a bounded, lower-weight BM25 signal;
- evidence-strength and causal-strength metadata break otherwise lexical ties;
- context packing removes empty diagnostic metadata before the production budget is
  measured.

The run writes one JSON object per deterministic miss to
`reports/evaluation/professional-brain/failure-registry.jsonl`. Each object includes
the metric, expected and observed IDs, missing IDs, a stable `root_cause_code`, and a
reproduction status. These are retrieval findings only; model comparisons remain
`NOT_EXECUTED` unless an authorized provider configuration is present.
