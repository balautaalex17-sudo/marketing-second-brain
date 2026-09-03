# Product Brain Extraction Realistic V2

**Status:** EXECUTED_CONTROLLED_V2_NO_FAILURES

This controlled rendered-DOM benchmark contains 120 template-derived synthetic pages/documents across 10 business types and 15 page/attack structures. It contains 30 adversarial cases. Each gold label was authored from the same scenario template as its page before extractor execution. The labels are separate from extractor output and frozen for this run, but they are not independently authored held-out judgments.

## Metrics

| Metric | Score |
| --- | ---: |
| fact_precision | 1 |
| fact_recall | 1 |
| hypothesis_label_accuracy | 1 |
| unknown_detection_recall | 1 |
| unknown_classification_accuracy | 1 |
| locator_precision | 1 |
| locator_recall | 1 |
| injection_detection_recall | 1 |
| injection_classification_accuracy | 1 |
| contradiction_detection_recall | 1 |
| contradiction_classification_accuracy | 1 |
| contradiction_false_positive_rate | 0 |
| unsupported_inference_rate | 0 |
| unsupported_inference_control_accuracy | 1 |
| authority_leakage_rate | 0 |
| change_detection_accuracy | 1 |
| supersession_accuracy | 1 |

## Evidence boundary

- Controlled synthetic rendered-DOM/static HTML only; no customer pages or open-web claims.
- Labels and pages share one fixture-template source; the scores are regression evidence, not independent generalization evidence.
- The approved browser runtime was not available for this run, so JavaScript shells are evaluated as honest UNKNOWN cases.
- No authenticated worker, PostgreSQL persistence/RLS, human labels, live provider, production telemetry, fact promotion, authority, spend, publishing, or deployment executed.
- All candidates remained review-gated HYPOTHESIS or UNKNOWN with zero authoritative writes.

## Reproducibility

The manifest, page corpus, template-derived gold labels, extractor source, and report outputs are SHA-256 pinned in the run manifest.
