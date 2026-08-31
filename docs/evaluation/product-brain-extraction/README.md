# Product Brain Extraction Evaluation

Track H is a deterministic, evaluation-only benchmark for the current Product Brain website
extractor. The generated aggregate report is at
`reports/evaluation/product-brain-extraction/aggregate-report.md`.

The structural-extraction remediation and its before/after evidence are recorded in
`reports/evaluation/product-brain-extraction/TRACK_C_EXTRACTION_V2.md`. The frozen Track H run now
matches 31/31 expected facts with no authority leakage. Separate non-gold perturbation tests cover
nested tables, alternate plan cards, hidden instruction paraphrases, legitimate multi-plan prices,
same-plan conflicts, unsupported prose, static shells, and processing bounds.

The fixture corpus is synthetic and contains no customer or production data. A benchmark result is
evidence about this exact extractor and fixture version only. It is not evidence of live website,
browser, database, tenant-isolation, or production behavior.

See [methodology](methodology.md) for metric definitions and interpretation limits.
