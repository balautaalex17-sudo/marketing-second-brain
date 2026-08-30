# Synthetic benchmark

Run the benchmark through the focused test suite:

```text
npx vitest run tests/growth-diagnostician
```

`scenario-inputs.ts` contains 64 tested bundles and the eight minimum-pair definitions.
`scenario-expectations.ts` contains held-out expected labels. `benchmark.ts` passes only each bundle
to the deterministic engine, then scores the returned diagnosis against the separate expectation.

The committed report is documented in `../../docs/growth-diagnostician/BENCHMARK.md`. Regenerate
the result after any rule, contract, scoring, scenario, or finalized bridge-adapter change.
