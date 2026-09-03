# Professional Brain Benchmark v1

This folder contains a provider-neutral, held-out benchmark for four systems: a generic model, raw frozen-corpus RAG, routed Professional Brain, and routed Professional Brain with contradiction and qualification expansion.

**Held-out** means the tested answer model receives the scenario but never receives the expected rubric. **RAG** (retrieval-augmented generation) means the harness selects frozen evidence and supplies it with the question. The raw-RAG index is created in memory from tracked artifacts and is never imported into production.

## Run

From the repository root:

```powershell
node evaluation/professional-brain/run.mjs
node --test tests/evaluation/professional-brain/benchmark.test.mjs
```

The default run always executes deterministic retrieval. Model generation runs only when all five settings exist and `PB_BENCHMARK_AUTHORIZED=true`:

```text
PB_BENCHMARK_BASE_URL
PB_BENCHMARK_API_KEY
PB_BENCHMARK_MODEL
PB_BENCHMARK_GRADER_MODEL
PB_BENCHMARK_AUTHORIZED
```

The endpoint must expose an OpenAI-compatible `chat/completions` JSON interface. The answer and grader models are separate configuration fields, and the manifest records whether they resolve to different models. Each answer receives at least two label-blind grading calls against a separately stored rubric; context shape may still reveal the treatment arm.

The tracked deterministic v4 replay uses the fixed run date in `benchmark.config.json` and keeps the production-aligned 1,800-token default context budget with a 2,500-token hard ceiling. It normalizes intent with phrase boundaries, decomposes multiple problems, resolves those problem labels through the frozen route definitions, applies explicit evidence eligibility, then ranks and expands linked qualifications, relationships, and contradictions. An uncovered sole route returns no evidence; an uncovered secondary route remains a blocker without suppressing covered evidence. The actual query-only route and retrieval probes currently match 22/40. These are retrieval diagnostics only. Model answers, blinded grades, and any claim of superior decision quality remain `NOT_EXECUTED`.

The immutable comparison rubric is hash-pinned and is never rewritten by the run. Reports separately show the original frozen-rubric metrics and a corrected rubric that restores derived `QUALIFIES` expectations while scoring 19 genuinely non-qualification declarations through the relationship channel.

## Outputs

- `manifests/baseline-manifest.json`: baseline commit plus current-versus-baseline hashes of protected frozen inputs.
- `grades/immutable-frozen-rubric-retrieval-grades.jsonl`: deterministic retrieval scores against the unchanged comparison rubric.
- `manifests/scenario-manifest.jsonl`: model-visible scenario inputs with rubric references only.
- `manifests/model-configuration-manifest.json`: safe configuration metadata without credentials.
- `raw-outputs/retrieved-context.jsonl`: retrieved context kept separate from answers.
- `raw-outputs/model-answers.jsonl` or a truthful `NOT_EXECUTED` record.
- `expected-rubrics.jsonl`: hidden expected evidence and judgment rules.
- `grades/`: deterministic retrieval grades and, when authorized, blinded structured grades.
- `../../reports/evaluation/professional-brain/`: aggregate report, run manifest, and failure registry.

See [methodology](../../docs/evaluation/professional-brain/methodology.md) for metric definitions and interpretation limits.
