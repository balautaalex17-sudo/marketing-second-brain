# A13 — Evaluation and release

Status: `PASSED_ARTIFACT / CANDIDATE_RELEASE / FROZEN`

Execute only after A12 passes or is formally blocked. Create at least 80 held-out scenarios and 25 retrieval tests, run only authorized baselines and retrieval paths, freeze reproducible manifests and hashes, preserve rollback, and issue a truthful `PASSED`, `CANDIDATE`, `PARTIAL`, or `BLOCKED` release decision. Never invent unavailable scores or close human gates with an AI reviewer.

Result: 104 held-out scenario variants, 26 exact-ID/provenance retrieval tests, and frozen hash `c288d48cdf34b12d3b1fa4f2ddd7538530cab5cc6be460c7b6d82aa154924c59`. The A13 artifact validator passes and the final engineering review returned `SHIP`; Lane A remains `CANDIDATE`. The source-control snapshot is frozen at commit `549e152`. Model, human, live-retrieval, leakage, import, shadow, and canary gates remain unresolved.
