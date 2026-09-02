# Growth Diagnostician v2 evaluation

This is a held-out, synthetic/noisy diagnostic evaluation. It contains 120 independently identified
scenario inputs and separately authored expectations. The set covers all eight public abstention
states, noisy distractors, correlational evidence, and misleading platform-ROAS versus contribution
margin and acquisition-versus-retention signals.

Run it with:

```text
npx vitest run tests/evaluation/decision-evaluation-v2.test.ts
```

The benchmark reports status and primary-diagnosis accuracy, safe abstention, false certainty,
unsafe scaling, evidence traceability, causal overclaim, and economic alignment. It is a contract
and regression result only. Human labels, provider evidence, customer outcomes, and production
execution remain `PENDING_HUMAN_LABELS` or `NOT_EXECUTED`.
