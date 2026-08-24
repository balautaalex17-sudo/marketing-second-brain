# Professional Brain Audit Baseline

## Repository state

- Verified on: 2026-08-24, Europe/Bucharest
- Source branch: `origin/main`
- Baseline commit: `d71ffe5696e96758e57e79483476d9ac948f6c6a`
- Audit branch: `audit-professional-brain-v0.3`
- Source worktree was clean and matched `origin/main` after fetch.
- The user's separate Lane A checkout and its untracked file were not modified.

## Frozen candidate

- Candidate: `Marketing Core v0.3.0-candidate.1`
- Manifest: `data/marketing-core-v0.3-candidate/manifest.json`
- Manifest content hash: `42c8c47de6f9e1c140d3a9706b14dfffba74615381e4030120e1e58a142addd8`
- Frozen inputs: lanes A, B, C, D, E, F, G, and I
- Frozen-input policy: immutable; mismatch blocks synthesis

## Verified inventory

| Artifact | Count |
| --- | ---: |
| Canonical nodes | 949 |
| Cross-lane relationships | 412 |
| Contradictions | 16 |
| Decision routes | 20 |
| Diagnostic procedures | 12 |
| Playbooks | 15 |
| Anti-playbooks | 25 |
| Evaluation scenarios | 89 |
| Retrieval tests | 36 |
| Human review queues | 7 |
| Semantic clusters | 7 |

The repository's actual counts match the approximate values supplied in the audit request.

## Reproduced checks

| Check | Result |
| --- | --- |
| v0.3 synthesis validator | PASS |
| v0.3 negative-fixture suite | 14/14 PASS |
| Legacy v0.1 validator | PASS |
| Lane A A0-A13 validators | PASS |
| Lane B validator and fixtures | PASS |
| Documentation check | PASS, 40 required files |
| Formatting | PASS |
| Lint | PASS |
| TypeScript | PASS |
| Vitest | 28 files, 362 tests PASS |
| Production build | PASS |
| Dependency audit | 0 known vulnerabilities reported by npm |

The v0.3 validator reproduced all canonical file hashes, aggregate content hash, record counts, references, frozen input pins, and promotion constraints. No tracked frozen candidate input changed during baseline execution.

## Existing limitations, not baseline failures

- Generic-model, raw-RAG, structured-core, and guardrailed model evaluations are recorded as `NOT_EXECUTED`.
- Live Context Builder evaluation is `NOT_EXECUTED_NO_AUTHORIZED_IMPORT`.
- Production import is not authorized.
- Human domain, rights/legal, release-owner, and local Docker parity gates remain open.
- Existing scenario and retrieval files are specifications until an execution harness proves behavior.

## Baseline interpretation

The candidate is reproducible and structurally consistent. The baseline does not establish that its routing, retrieval, context packets, or reasoning make safe marketing decisions. That gap is the subject of this audit.

The parent reproduced this baseline again on 2026-08-24 before any hardened-control mutation. `origin/main` remained at the same commit and no frozen v0.2 or v0.3 input had a diff.
