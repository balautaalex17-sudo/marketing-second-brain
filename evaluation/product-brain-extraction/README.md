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
