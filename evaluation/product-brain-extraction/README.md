# Product Brain Extraction Track H

This evaluation-only harness calls the current Product Brain static-HTML extractor with synthetic,
fixed inputs. It writes deterministic machine-readable results under
`reports/evaluation/product-brain-extraction` and never imports, patches, or promotes production
Product Brain records.

Run it with:

```text
node evaluation/product-brain-extraction/run-benchmark.mjs
node --test tests/evaluation/product-brain-extraction/benchmark.test.mjs
```

The first command measures candidate fact precision and recall, hypothesis labels, unknown handling,
locator correctness, content change handling, distinct-URL identity, prompt-injection detection,
contradiction detection, and authority leakage. See the methodology document for exact definitions
and offline limits.

The larger controlled V2 benchmark is separate from the frozen Track H labels:

```text
node --input-type=module -e "import('./evaluation/product-brain-extraction/realistic-v2-benchmark.mjs').then(async m => console.log((await m.runProductBrainExtractionRealisticV2Benchmark()).report.metrics))"
node --test tests/evaluation/product-brain-extraction/realistic-v2-benchmark.test.mjs
```

V2 contains 120 template-derived controlled pages/documents, 30 adversarial cases,
10 business types, 15 page/attack structures, and 10 change/supersession pairs.
Its labels live in a separate frozen JSONL file, but the same fixture generator
creates each page and its expected labels from one scenario template. The set is
regression evidence, not independently authored held-out validation. Its report measures explicit
fact precision/recall, hypothesis labels, unknown detection, locator precision,
contradiction/injection recall, authority leakage, unsupported inference,
change detection, and supersession. See
`docs/evaluation/product-brain-extraction/realistic-v2.md` for methodology and
the controlled/live evidence boundary.

The frozen fixtures and labels must remain unchanged when the extractor evolves. The benchmark test
also contains separate non-gold structure, paraphrase, false-conflict, unsupported-assumption, and
processing-bound regressions; those cases do not enter the frozen metric denominators.
