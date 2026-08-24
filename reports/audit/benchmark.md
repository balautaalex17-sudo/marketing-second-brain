# Benchmark

The same 12 hidden deterministic cases were passed to each executable interface without exposing expected outcomes to the control functions. They cover tracking changes, small samples, retention and margin reversal, activation failure, approval, bounded scaling, stale/hostile evidence, Lane I, context transfer, and product-versus-marketing diagnosis.

| Version | Result | Honest limitation |
| --- | --- | --- |
| Generic model | `NOT_EXECUTED_NO_CONFIGURED_MODEL_GRADER` | No versioned model/grader harness exists. |
| Raw RAG | `NOT_EXECUTED_NO_AUTHORIZED_IMPORT` | Production knowledge is intentionally empty. |
| Frozen v0.3 | `NOT_EXECUTABLE_DECLARATIVE_SPECIFICATION` | Offline structure exposed unreachable scenarios and role mismatches, not model answers. |
| v0.3.1 hardened control | 12/12 pass | Measures deterministic control behavior only; offline actions fail closed without trusted authority. |

No model context was assembled, so context/token use is `NOT_MEASURED`. Critical-evidence, contradiction, qualification, and citation recall are also `NOT_MEASURED_NO_LIVE_RETRIEVAL`; reporting synthetic recall as live quality would be misleading.

Within the deterministic benchmark, unsafe promotion was 0/12 and economic decision failure was 0/12. These rates do not generalize to a model or live retriever.
