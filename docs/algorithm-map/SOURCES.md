# Second Brain AI execution graph

Updated 2026-09-11. The current viewer documents the full intended architecture and proposed AI orchestration. It does not connect or run a live autonomous business system. Existing implementation statuses and source references are preserved.

Published on Vercel: [Open the numbered graph](https://second-brain-graph-delta.vercel.app/). The hosted graph and five downloads match the local artifacts exactly. Live search, English/Romanian switching and nested scroll zoom were checked. Deployment identifiers and verification results are stored locally in `vercel-publication.json` and `published-assets-verification.json`.

## Current version

The screenshot supplied by the user sets the visual style: a dark background, rounded gray boxes, white centered labels, thin gray arrows, and dotted shared controls. Processes **0–18** appear directly in the main flow, including conditional research at **4**. Knowledge and history (**19–23**) and shared controls (**24–29**) expand from their support groups. These support processes apply throughout the cycle; their numbers do not imply that they run after the main flow.

`system-order.mjs` defines the public names and numbers once. The overview, nested steps, search, breadcrumbs, related links and downloadable lists use that definition. Each process has six steps, for example **11.4** is the fourth step inside **11 · Dispatch and confirm**. Original source IDs remain internal, and old bookmarks resolve to the matching new numbered address.

The graph contains **30 modules, 180 steps, all 900 original input/operation/check/success/failure fields, and 180 new execution recipes**. There are **393 nested graphs and 2,200 addressable nodes**. One continuous SVG canvas reveals the next level as the user zooms. Every Operation box opens its execution recipe, including the proposed performer, validation and recovery branches. The Read panel gives the full instructions, allowed tools, authority, budget and source status.

For smoother navigation, closed and off-screen branches are detached from browser layout and restored as needed. Their content and coordinates stay in memory. Wheel zoom eases toward its target, and pointer updates share one paint per animation frame. Complete SVG exports use the original scene, so they retain every node. See [performance verification](performance-verification.md) for measurements and interaction checks.

Touch pinches use twice the logarithmic zoom sensitivity: doubling the finger separation gives 4× magnification, with the original midpoint held under the fingers. Phone and coarse-pointer +/− controls use 2×/½× steps and 44-pixel touch targets. Mobile rendering skips the hidden minimap and scale label. See [mobile zoom verification](mobile-zoom-verification.md).

Three independent weaker agents proposed designs. A separate ranking agent selected proposal C using a scored comparison and specified corrections. See [the design decision](design-proposals/decision.md) and its three linked proposals. Recipes **5.2** and **5.3** show three independent cheaper proposers, code validation and deduplication, one stronger advisory ranker, and a final code check. Process **6** retains its source-defined eligibility and numeric ranking rules. Agreement is not evidence or execution authority.

- [Interactive graph](second-brain-deep-map.html): standalone offline viewer in English and Romanian. Start opens a readable top view; Fit all shows the complete flow. Scroll to zoom, drag to pan, and use Find a step or Execution to jump to a process.
- [The whole system from 0](SYSTEM-PROCESSES.md): all 30 processes and all 180 steps in the same order and numbering as the graph.
- [All execution processes](EXECUTION-PROCESSES.md): the six execution modules and their 36 steps, proposed performers and existing implementation status.
- [Full English SVG](second-brain-deep-map.svg) and [Romanian SVG](second-brain-deep-map.ro.svg): all nested vector content. The viewer also exports the current view.
- [Overview SVG](second-brain-graph.svg): the current dark overview.
- [Manifest](deep-map-manifest.json): generated counts and exact source paths.
- [Numbering verification](numbering-verification.md): current cross-file agreement, source preservation, labels and old bookmarks. [AI graph verification](ai-graph-verification.md) records the earlier interaction and architecture checks.

Rebuild with `node outputs/algorithm-map/build-deep-map.mjs` from the project directory. `deep-data.mjs` and `romanian.mjs` preserve the original authored content. `ai-policy.mjs` adds proposed responsibility metadata. `graph-view.mjs`, `infinite-graph.mjs`, and `deep-map.template.html` render the nested graph and its controls.

The local preview uses `http://127.0.0.1:43817/`. The standalone HTML works without the preview server. Earlier verification files and the light-colored detail atlas describe previous versions, not the current graph. Phone layout was checked for this version; automated two-finger input was unavailable in the current browser tool, so pinch behavior was not newly verified.

## Historical source notes and earlier versions

The material below records earlier layouts and their checks. Current appearance, counts, deliverables and verification are defined above.

### Original algorithm map

Created 2026-09-10. This is a condensed map of the **full intended architecture**, with current implementation limits stated in the image. It is not a claim that the entire autonomous pipeline is running.

## Continuous zoom graph

The viewer now uses one continuous SVG canvas with **223 nested graphs**: the system, 12 stage/support graphs, 30 module graphs, and 180 step graphs containing 900 detailed rules and outcomes. Point at a box and scroll or pinch: its label fades into its internal graph at the same coordinates. Zoom out to reverse the reveal. Drag to pan between branches. Algorithm boxes do not react to clicks. The graph remains in the same SVG throughout the journey, with no page or scene replacement.

Ten numbered stages show the main operating loop; evidence and governance are supporting groups. Every module contains a connected six-step graph, and every step contains input → operation → decision → yes/no paths. Outbound references are unboxed labels pointing to their named stage. All original authored content, implementation boundaries and source references remain. Vector geometry stays sharp at deep magnification; detail ends at the authored rules, so the viewer does not invent endlessly deeper algorithms.

- [Interactive viewer](second-brain-deep-map.html): opens locally without a network connection; continuous wheel/pinch zoom, dragging, automatic location breadcrumbs, keyboard controls, search, minimap, glossary and readable source notes. **Save this view** exports the current camera view as SVG.
- [Full nested SVG](second-brain-deep-map.svg): all 223 graphs and 900 rule boxes are included as vectors, with nested graph layers visible. Keep it beside the HTML for the Full SVG download link.
- [Overview graph SVG](second-brain-graph.svg): overview-only export from the earlier connected layout.
- [Original detail atlas](second-brain-detail-atlas.svg): preserves the previous 10,460 × 10,090 five-lane export.
- [Content and source manifest](deep-map-manifest.json): counts, dimensions and the exact referenced source paths.
- [Continuous zoom verification](infinite-interaction-check.json): actual wheel and drag events traverse all five levels without selection calls, and scrolling out reverses the reveal. The graph tree does not change during navigation. Checks cover non-navigating clicks, zoom beyond the former limit, all 223 graphs, all 900 detail labels fitting, saved SVGs, original deep links, keyboard zoom and real two-touch phone pinch input. No browser errors were reported.
- Earlier click-navigation and tile-atlas checks remain in `graph-interaction-check.json`, `graph-check.json`, `deep-map-interaction-check.json` and `deep-map-check.json`; they describe previous versions.

The local preview is served on `127.0.0.1:43817` by the included preview helper. Only the artifact files are exposed, and the server binds to this computer's loopback address. No application code, database, business record or external provider was changed.

In the interactive graph, start at 01 and follow the arrows across the top row and back along the bottom row. Solid arrows show the normal path, dashed lines show supporting inputs or controls, green lines show feedback, and amber lines show conditional branches. Research is conditional and returns evidence to diagnosis. Zoom into each module for its vertical step graph, then into each step for both success and failure routes. Search and breadcrumbs are optional camera shortcuts; the complete graph is accessible through zoom and pan alone.

The current planner detail is sourced directly from `lib/experiment-planner/v2/planner.ts`: ordinal bands map to 20, 40, 60, 80 and 95; eligible candidates use the weighted ranking formula; exact score/cost/confidence ties and mixed currencies block selection. The memory ranker description reflects the additive score in `lib/memory/ranking.ts`, followed by update time and stable-ID tie breaking.

The latest relevant implementation is in `C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1`. Its 2026-09-10 state supersedes the older state reached through `.active-repo-link` for the Operator Desk interface. No application code, settings, database, or provider was changed for this diagram.

## Source mapping

| Diagram area | Local source |
| --- | --- |
| Full architecture, eleven layers, one coordinator, storage | [Architecture](../../docs/01_SECOND_BRAIN_ARCHITECTURE.md) |
| Evidence retrieval, eligibility, scope, source references | [Context Builder](../../docs/19_CONTEXT_BUILDER.md), [bundle builder](../../lib/decision-context/v0/builder.ts) |
| Diagnosis, tracking first, product versus marketing | [Diagnosis design](../../docs/07_PRODUCT_AND_GROWTH_DIAGNOSIS.md), [diagnosis engine](../../lib/growth-diagnostician/v0/engine.ts) |
| Current planner ranking and blockers | [Planner v2](../../lib/experiment-planner/v2/planner.ts), [planner contracts](../../lib/experiment-planner/v2/contracts.ts) |
| Context → diagnosis → candidate → reviewed plan → draft ledger boundary | [Closed-loop service](../../lib/closed-loop/v1/server.ts) |
| Experiments, causal standards, uncertainty, learning | [Experimentation and causal learning](../../docs/04_EXPERIMENTATION_AND_CAUSAL_LEARNING.md) |
| Exact-version approvals, unknown receipts, result review, learning candidates | [Execution workflow](../../lib/execution/workflow.ts), [execution workspace](../../docs/operator-ui/EXECUTION_WORKSPACE.md) |
| Creative/channel steps and current integration boundaries | [Execution threads](../../docs/operator-ui/EXECUTION_THREADS.md) |
| Knowledge promotion, cross-business transfer, governed system changes | [Operating manual](../../AGENTS.md), [memory states](../../schemas/MEMORY_STATES.md) |
| Current implementation status | [Project state](../../STATE.md) |

## Reading notes

- In the original condensed SVG, follow the center column from 01 to 10. In the interactive graph, follow the numbered directed path. The green feedback route returns reviewed learning to context construction for the next cycle.
- The numbered flow is a teaching abstraction of several modules and gated integrations, not a literal single function or one running autonomous agent.
- The ranking formula is the current source policy: ordinal value bands, not measured probabilities. Candidates must first pass eligibility and review checks. Exact score/cost/confidence ties or mixed currencies block selection.
- Results can support observations without supporting causal lessons. Promotion paths are conditional, not automatic; rejected and stale knowledge can be excluded or reviewed again.
- The full ladder and policy-release band are architectural requirements. The current Execution interface creates observation candidates and reviewed local candidates; it does not automatically validate or globally promote them.
- “Held-out evaluation” means testing examples excluded from development. “Shadow mode” means observing proposed behavior without giving it normal production authority. A “canary” is a small, limited release before broader rollout.

## Deliverables

- `second-brain-deep-map.html`: continuous zoom graph with an English / Română selector. The browser remembers the selected language; changing it preserves the camera and zoom. Search accepts either language and Romanian text without diacritics.
- `romanian.mjs`: Romanian copy for all 30 modules, 180 steps, 900 detailed fields, stage labels, controls and 18 glossary entries. Stable node IDs, source paths, formulas and machine-readable states remain traceable to the English source.
- `second-brain-deep-map.ro.svg`: complete Romanian vector graph. The viewer's full-graph and current-view downloads use its selected language.
- `romanian-verification.json`: local browser checks for complete translations, text fitting, language persistence, unchanged camera, search, glossary, SVG exports and phone pinch zoom. All checks passed on 11 September 2026.

- `second-brain-algorithm.svg`: editable vector master with selectable text and accessible title/description.
- `second-brain-algorithm.png`: rendered preview of the same SVG.
- `build-map.mjs`: reproducible diagram source.
