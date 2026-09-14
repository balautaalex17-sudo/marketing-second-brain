# AI marketing judgment: verified gap map

Inspected 2026-09-13 before implementation. This is a local candidate, with no
commit, push, production migration, deployment, provider spend or publication authorized.

## Source reconciliation

The repository remote is `balautaalex17-sudo/marketing-second-brain`. The current
Operator Desk is in the `operator-experience-v1` worktree at `375125b`, with
uncommitted Execution thread/filter refinements. The sibling checkout is older
(`8967a24`) and lacks `lib/execution`. Existing edits are preserved.

The published architecture graph has separate static source in the workspace's
`outputs/algorithm-map`: `deep-data.mjs`, `ai-policy.mjs`, `graph-view.mjs`,
`build-deep-map.mjs`, and `site/index.html`. Its Vercel project is `second-brain-graph`,
not the Operator Desk beta. Its 2026-09-11 report explicitly says AI orchestration
is proposed and that graph verification proves no running model integration.
Published byte identity is a separate check; source existence is not deployment proof.

## Verified behavior and changes needed

| Area | Existing implementation and evidence | Gap / intended increment |
|---|---|---|
| Auth/context | `lib/decision-context/v0/server.ts`, `contract.ts`, exact measurement hash readers; tenant and business checks | Reuse the complete authorized bundle, including omissions/conflicts, rather than baseline-cited records only |
| Diagnosis | `lib/growth-diagnostician/v0/model-context.ts` explicitly freezes primary bottleneck, recommendation and confidence; `engine.ts` chooses them | Separate versioned model-led proposal; retain the deterministic baseline and record disagreements |
| Planning | `lib/experiment-planner/v0..v2` validates/ranks already complete governed blueprints | Synthesize incomplete candidate sketches, compare substantively, compile only supported operational details |
| Authority | `lib/closed-loop/v1/atomic-ledger-adapter.ts`, Ledger contracts and canary controls | Reuse exact persisted DRAFT and approval boundaries; no model-authored permissions/receipts |
| Execution | `lib/execution/service.ts`, `workflow.ts`, shared Operator workspace | Reuse records/reviews/results; authenticated experiment creation currently intentionally blocked pending authoritative composition |
| Learning | Ledger analysis/lesson services and Execution reviewed observation candidates | Retrieve scoped outcomes by mechanism/conditions; model interpretation must preserve descriptive/synthetic limits and change subsequent decisions appropriately |
| AI runtime | No inference adapter/configuration in affected paths; `.env.local` contains only Supabase/app configuration names | Server-only replaceable provider, configured model verification, structured outputs, finite task loop, explicit unavailable state |
| Budgets/security | Existing advertising caps do not cover inference | Separate per-run and aggregate inference reservations, consent and revision checks at each task, cancellation, uncertainty after external timeouts |
| Research/evidence | Governed private retrieval and authorized website ingestion exist | Focused decision-changing private retrieval; visible unavailable public/customer research; claim-level semantic assessment with source dependence |
| Evaluation | Deterministic planner/diagnosis, synthetic/browser and DB contracts exist | Software regressions plus separately gated baseline/single-model/workflow comparisons, ablations and pending expert judgments |
| UI | Overview, Business, Brain, Execution, Activity, Settings already exist | Add a compact judgment/review panel; preserve navigation and pending local edits |
| Graph | Static source already distinguishes proposed orchestration from implementation | Update responsibilities and local status honestly, retaining IDs |

## Corrections to audit assumptions

- Execution/results/reviews are not absent: they exist in the newer worktree.
- The diagnosis UI already explains that engine weighting is not probability of success.
  Preserve that compatibility meaning instead of claiming a new calibration.
- Ledger persistence has a real atomic adapter, including scope/revision checks. The
  missing part is authoritative candidate composition, not every storage primitive.
- The current demo's next investigation is a fixed Fieldwork projection, not demonstrated
  learned model behavior. New behavioral evaluations must not count that as AI reasoning.
- Existing result analysis assigns causal-design labels but consumes supplied effect values;
  it does not by itself prove a model-safe numerical analysis tool.

## Verification boundaries

No local model key or inference budget is configured. The Docker CLI exists but its
Linux engine was unavailable on the initial check. Authenticated persistence, live
model behavior, expert judgment and business impact require distinct evidence; source
tests and synthetic examples cannot stand in for them. Measurement M0 and
`PHASE_3_MASTER_EXECUTION_PROMPT.md` remain frozen.
