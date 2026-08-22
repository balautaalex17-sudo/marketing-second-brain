# Lane B Evaluation Report

## Candidate result

Lane B contains 27 held-out reasoning scenarios and 10 retrieval-test specifications. All scenario and retrieval references resolve. The full cross-lane Marketing License Exam and live Context Builder retrieval were not executed because import and cross-lane reconciliation are outside this task.

## Coverage

| Pack | Held-out scenarios | Retrieval specifications |
| --- | ---: | ---: |
| B0 methodology | 6 | 2 |
| B1 measurement and experimentation | 5 | 2 |
| B2 demand, segmentation, and positioning | 5 | 2 |
| B3 acquisition and advertising | 5 | 2 |
| B4 activation, retention, pricing, and monetization | 6 | 2 |
| **Total** | **27** | **10** |

The scenarios test correlation versus causation, insufficient evidence, shallow metrics, weak power, product-side bottlenecks, transfer failure, contradictions, reversible experiments, and uncertainty communication.

## Deterministic validation

The Lane B validator passes all 29 sources, 55 claims, 61 evidence records, 37 relationships, 28 counterevidence records, 27 scenarios, and 10 retrieval specifications. It checks:

- unique IDs and reference integrity;
- DOI syntax, integrity status, exact locators, and source versions;
- confidence ceilings and causal-language labels;
- evidence assignment and recorded effect-size units;
- counterevidence coverage for high-impact causal effects;
- reference-only rights and blocked approval states;
- held-out evaluation status;
- normalized per-file hashes, record counts, and overall manifest reproduction.

Eight negative mutations prove fail-closed behavior for duplicate IDs, broken references, excessive confidence, incompatible effect units, rights expansion, unsupported approval, missing direct claim-level counterevidence, and stale manifests. A separate positive test proves identical validation under LF and CRLF checkout line endings.

## What is not claimed

- Scenario answer quality was not scored.
- Retrieval precision, recall, ranking, and citation correctness were not observed.
- No production record was imported.
- No global playbook was approved.
- No Lane A relationship was authored.

## Later acceptance gate

After Lane A and Lane B are reconciled, an authorized evaluation should execute hidden scenarios and live retrieval against the merged candidate. It should fail any answer that universalizes a contextual effect, reports causation from association, ignores a required contradiction, or scales from a shallow outcome without downstream guardrails.
