# Proposal C: one execution graph with explicit ownership and recovery

Keep `deep-data.mjs` as the authored source of truth: its 30 modules, 180 steps, and 900 rule fields remain intact, including every input, rule, check, success output, and failure route. Treat `graph-view.mjs` as the business route and `infinite-graph.mjs` as the rendering starting point. Rebuild the projection around one typed graph manifest, so the UI never invents a second version of an algorithm.

## Visual and zoom model

Use a strict Mermaid-like visual language: `#181818` canvas, `#333` rounded boxes, centered white labels, thin gray solid arrows, and thin gray dotted arrows for shared controls. Keep the primary route mostly vertical: goal → context → diagnosis → selection → preparation → approval → execution → measurement → review → learning → context. Put knowledge and governance beside it as dotted support branches. Do not encode implementation status or risk with extra colors; show the exact status text at module zoom and keep the diagram visually quiet.

Reuse the existing nested scene idea, but make four camera levels explicit:

1. System: the ten-stage loop and two support branches.
2. Stage: its modules and recovery exits.
3. Module: six ordered steps.
4. Step: five fields, `input → rule → check → pass/fail`, with retries and escalation routes.

The same node ID stays selected while the camera moves, so zooming feels continuous. At every level, preserve a visible return arrow and a small breadcrumb. Render only the active detail layer when possible; this keeps the 1,122-node registry reusable and avoids a second layout engine.

## Execution completeness

Derive a step policy for all 180 steps without changing their authored text. Each step receives `owner`, `delegate`, `authority`, `retryClass`, `maxAttempts`, and `ledgerEvent` metadata. Code owns authentication, tenant boundaries, retrieval, validation, deterministic scoring, budgets, idempotency, provider calls, measurements, and state transitions. A human owns rights, consequential fact confirmation, live spend/publication approval, ambiguous conflicts, and learning/global promotion. Cheap AI owns bounded extraction, classification, summarization, format conversion, and candidate drafting. Strong AI owns synthesis, diagnosis, adversarial challenge, and explanations when evidence is already assembled. AI outputs are proposals with provenance; only code can pass gates or mutate execution state, and only the authorized human can approve consequential work.

Every failure route maps to one of four deterministic outcomes: retry-safe, reconcile-first, human-review, or blocked. Retry-safe work reuses the same idempotency key, records attempt number, applies bounded backoff, and stops at `maxAttempts`. Unknown provider outcomes always reconcile the original attempt before another request. Human-review preserves the current version and resumes only after a new review event. Blocked routes return the missing evidence or gate instead of silently skipping the step. K6 records requested, acknowledged, delivered, stopped, and unknown states separately, so completion never gets inferred from a request.

## Candidate generation and selection

At D4/D5, and optionally for E2, L6, and G5, run three independent cheap candidate generators against the same frozen context. Give them different lenses such as evidence-first, constraint-first, and failure-first. Require structured candidates with citations, assumptions, cost, metric, stop rule, and unresolved risks. Deduplicate by a stable candidate key.

A separate ranker reviews the candidate set, explains disagreements, and proposes an order. Its output is advisory metadata. D6 still performs hard eligibility filtering and the deterministic score (`4×information + 3×commercial + 2×confidence + (100−cost)`), with stable tie handling. The ranker cannot approve, change evidence state, bypass a gate, or overrule that score. If no candidate passes, the graph loops to research or diagnosis.

## Honest status

Carry each module’s current status and source links directly from `deep-data.mjs`; expose them at module zoom and in an accessible detail panel. Mark design, implemented source logic, integration-gated, and live-NO_GO exactly as authored. A visible execution path means “defined and governed,” never “connected to production.”

This is the smallest coherent rebuild: preserve authored data, extend one manifest with ownership/retry metadata, reuse nested camera mechanics, and add explicit loops where the existing failure routes already require them.
