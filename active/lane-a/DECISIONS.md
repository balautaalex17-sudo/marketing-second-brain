# Lane A decisions

## 2026-08-22 — Isolate Lane A as v0.2 candidate

- Decision: Build `Lane A Official Platform Core 0.2.0-candidate.1` in a separate candidate workspace.
- Reason: The frozen v0.1 candidate must remain reproducible and rollback-safe.
- Consequence: No v0.1 data, workbook, manifest, or frozen report may be silently rewritten.

## 2026-08-22 — Conservative rights default

- Decision: Treat public official documentation as `REFERENCE_ONLY` unless a human rights reviewer approves broader permissions.
- Consequence: Store metadata and original summaries only. Do not retain excerpts or full text, create embeddings, fine-tune, redistribute, or claim commercial reuse permission.

## 2026-08-22 — Candidate-only release boundary

- Decision: Keep Lane A as `CANDIDATE` until real specialist, rights/legal, evaluation, import, and release-owner gates are recorded.
- Consequence: Automated review may improve structure but cannot satisfy a human gate.
