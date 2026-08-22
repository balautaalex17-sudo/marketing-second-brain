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

## 2026-08-22 — A0 measurement model

- Decision: Represent contribution margin as a `DERIVED_MEASURE`, not an atomic behavioral event, while preserving its stable canonical ID.
- Decision: Preserve event non-equivalence as reciprocal references and reject unknown or self-referential targets.
- Decision: Record a current unversioned product status when an official page has no fixed API/product version; never use `UNKNOWN` when the product generation is established.
- Consequence: A0 can be referenced by later platform mappings without implying that clicks equal visits, attribution equals incrementality, or revenue equals contribution margin.

## 2026-08-22 — Efficient Lane A review gates

- Decision: Use fresh Sol review only for final A1 acceptance, combined A2–A5 acceptance, and the final Lane A candidate, unless a consequential schema, security, or public-interface change requires an extra gate.
- Reason: Deterministic checks and parent sampling cover routine sub-pack acceptance more efficiently than repeated full reviews.
- Consequence: A2 has no standalone Sol review. A2–A5 receive one combined review after parent verification.

## 2026-08-22 — A1 evidence-quality exception

- Decision: Accept 87 direct Google/YouTube sources for 164 atomic coverage topics instead of forcing the 25–35 planning range.
- Reason: The retained sources contribute distinct operational mechanics, API boundaries, policies, or exact locators; consolidating them would create unsupported aggregate coverage.
- Consequence: After the permitted release-blocking metric-provenance repair, A1 is closed at manifest `49052726…9733`; do not reopen Google coverage unless another release-blocking validator defect is found.

## 2026-08-22 — Final dependency and test-order freeze

- Decision: Reuse A1 `MC-A1-SRC-086` in A8 instead of retaining a duplicate Search Console source; narrow A8's reporting claim to the exact click and canonical-URL locator.
- Decision: Run Lane A builders and validator files in dependency order, and run Vitest files serially because their deterministic rebuild fixtures replace shared upstream directories.
- Consequence: Accepted downstream hashes changed without adding vendor sources or claims. Lane A has 272 unique sources, 465 claims, and a final A13 hash of `c288d48c…24c59`.
