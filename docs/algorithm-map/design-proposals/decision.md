# Ranked design decision

**Winner: C, with a mandatory module-level overview and selected zoom details from B.** None of the proposals should be built unchanged: all three replace the screenshot’s visible D1, D2, D3, D4, K5, D5, D6 nodes with broad stage names.

Scores are design judgments out of 10; totals apply the requested weights.

| Rank | Proposal | Screenshot 25% | Completeness 25% | AI / authority 20% | Continuous zoom 20% | Reuse 10% | Total /100 |
|---|---|---:|---:|---:|---:|---:|---:|
| 1 | C | 6 | 9.5 | 9 | 8.5 | 9 | 82.75 |
| 2 | B | 6 | 8.5 | 9.5 | 9 | 8.5 | 81.75 |
| 3 | A | 6 | 8.5 | 7.5 | 8 | 8.5 | 75.75 |

C wins narrowly through execution states, recovery coverage, and reuse of the existing nested scene. Its proposed retry policies still need source verification. B offers the clearest navigation and authority separation, but calls the fourth AI only a critic. A’s suggestion that AI can choose within a score band is incompatible with preserving the deterministic planner’s selection and ambiguity rules. These are evidence-based design assessments, not a vote about implementation truth.

## Build prescription

1. **Show modules immediately.** Use a dark Mermaid-style canvas (`#181818`), `#333` rectangles, centered white labels, thin gray directional arrows, and dotted shared-control links. The initial viewport must clearly show the vertical D1 → D2 → D3 → D4 → D5 → D6 route, using actual module titles and IDs. Branch from D4 to K5 for missing evidence and return to diagnosis after research. Continue downward into E1–E6 and L1–L6, with the learning return routed outside the main spine. Do not shrink the entire long graph until labels become unreadable. “Fit all” is a separate navigation control.

2. **Keep all 30 modules reachable.** Place compact Knowledge/history and Governance support containers beside the main route. They contain K1–K4/K6 and G1–G6 respectively; K5 already has its own canonical position. Use dotted connectors for support, without implying every module invokes every control. Stage names may appear as quiet section captions or navigation categories, never substitute for the visible module boxes.

3. **Reuse one data source and camera.** Preserve `deep-data.mjs` text, IDs, source links, statuses, and relationships. Adapt `graph-view.mjs` geometry and `infinite-graph.mjs` nested transforms instead of creating separate zoom pages. Use a presentation-parent map for the changed ownership hierarchy; do not depend on the old stage parents. Preserve legacy stage navigation through aliases. Replace the hard-coded 1,122 rendered-node assumption with verified coverage of 30 modules, 180 steps, and 900 field nodes, plus valid navigation aliases.

4. **Make zoom continuous and readable.** Modules unfold into six vertical steps; steps unfold into input → operation → check → success/failure. Camera position and selected ID remain stable. Reveal details according to their projected screen size, with a short crossfade and hysteresis to prevent flicker. Use B’s breadcrumb, minimap, contextual references, keyboard navigation, and focus/back controls. Offscreen detail may be culled while its coordinates and searchable identity remain available.

5. **Represent AI across all processes.** Give every step an explicit performer and authority statement derived from its rule. Code-only and human-only steps must say so. Keep all 900 authored fields intact. Let each OPERATION field reveal one bounded execution graph: route → performer(s) → validate → deliver/hold. This adds a concrete recipe to every step without crowding the five-field view. Show inputs, AI output contract, verification, failure handling, and downstream execution where AI actually applies. Supplemental recipe nodes need separate stable IDs and coverage checks. At suitable D4/D5 candidate tasks, depict three independent weaker proposal generators → code validation/deduplication → one stronger advisory ranker. The ranker explains a proposed ordering with citations and uncertainty. D6 alone applies eligibility, the existing numeric score, tie rules, and BLOCKED results. Human approval and code-enforced spend/execution gates remain separate. E2, L6, or G5 may use this pattern only where supported, or explicitly as a proposed extension. Agreement between agents never verifies a fact.

6. **Preserve implementation truth.** Display exact authored statuses and sources at module/detail zoom. Proposed AI orchestration and recovery metadata must be labeled proposed unless verified in source. Preserve requested, confirmed, unknown, stopped, and blocked distinctions where authored. Do not invent retries, attempt limits, ledger events, or live integrations; unknown provider outcomes require the existing reconciliation policy.

Keep both English and Romanian usable offline, including all added labels, recipes, controls, and status explanations. Acceptance: inspect initial screenshot fidelity, complete registry and 180-recipe reachability, representative AI/code/human branches, execution uncertainty and failure routes, continuous wheel/pinch zoom, readable keyboard navigation, and both languages.
