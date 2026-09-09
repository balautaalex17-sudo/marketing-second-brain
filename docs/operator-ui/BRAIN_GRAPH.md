# Brain knowledge graph

The demo Brain is an interactive map of the records available in Fieldwork at `/demo/fieldwork/brain`. Its natural clusters, degree-sized points and thin straight links follow the user's Obsidian reference. The canvas uses the same pale background as the surrounding dashboard. A permanent right column provides business context; selecting a record replaces that summary with its evidence and connections without resizing the graph.

## Coverage

The untouched sample contains 308 nodes and 519 explicit links: 16 business records, 134 business fields, nine business sections, five evidence records, three business measurements, two proposed studies, one recorded learning, three import examples, four activity examples, three reviews, 30 catalogue channels, 72 metric definitions, 18 marketing reference records and eight derived collections. Local business records, changed fields, draft notes and saved study drafts extend this graph.

Collections mean membership. Related records mean a recorded association. Neither becomes causal evidence. Every edge has a readable relationship and existing endpoints. Missing fields are dimmed, filled points; their inspector preserves the unknown value. The 120-order aggregate never generates invented individual orders.

Business evidence uses the fictional Fieldwork EUR sample. Channel and metric catalogues represent coverage, with no connected accounts. Marketing reference figures have a separate scope and retain their sample limitations. Traffic paths and sparkline geometry are not measured observations.

## Business context

The default right column derives its content from the graph rather than a decorative illustration:

- Review next: all recorded review items, with their status and consequence. The sample includes conflicting prices, missing fulfillment costs and proposed study choices.
- Latest learning: the newest dated learning and its actual description. Offer confirmation does not imply a measured conversion effect.
- Evidence limits: blocked business measurements, missing-field count and a link to the source register.

Entries focus their actual connections and open the record inspector. The missing-details control opens the filtered record list. The summary always describes business evidence, independently of a temporary graph filter. Private reviewed markers do not silently resolve evidence conflicts. No numerical confidence estimate or live-agent claim is invented.

## Interaction

- Drag the background or an individual point, zoom around the cursor, pinch with two fingers, use Fit, or expand the workspace. Keyboard arrows and +/−/Home control the camera. List provides keyboard access to every matching record.
- Search titles, descriptions, values, status and private notes. Filters include scope, type and missing details. Display offers optional dark canvas, colour by type, node size, link visibility and labels.
- Hover emphasizes direct connections. Selection opens value, evidence limits, dates, related records and the original destination. It updates the shareable URL using native history without a server navigation or automatic camera refit.
- Local graph offers one to three connection levels. Evidence and dependency traversal exclude structural, undirected and conflict links. Focus retains the existing node positions; filtering only fits the camera to the chosen records.
- Graph/List switching preserves the mounted canvas, positions and camera. Full screen includes search, filters, context and the inspector. On narrow screens the context/inspector follows the graph; selecting a record scrolls to its details.
- Private review notes and reviewed markers persist in browser storage and export with the graph. They never confirm a fact or approve execution. Save errors preserve unsaved text.
- Needs attention, Learnings, Sources & data and the isolated import-review workflow remain available. The previous demo measurement URL is compatible; authenticated navigation is unchanged.

## Rendering and motion

A Canvas 2D engine owns pixels and pointer gestures. React owns controls and record content. A Web Worker computes a bounded D3 force layout away from the main UI thread using copies of the records. Actual links determine clusters; there are no fixed group anchors or invented filler nodes. Worker restrictions fall back to a bounded local layout.

Pan is direct with brief inertia; zoom uses a short camera transition. Node dragging allows gentle physical relaxation for graphs up to 650 nodes. No decorative particles or perpetual animation run. Rendering stops when idle, offscreen or in a hidden tab. Reduced motion removes inertia, physical relaxation and camera easing. Labels use measured overlap bounds, appear with zoom/inspection and keep a stable position below each point. Pixel ratio is capped at two.

## Files and validation

- `lib/operator/brain-graph.ts`: graph projection and relationship traversal.
- `components/operator/brain-workspace.tsx`: views, filters, inspector, local review and export.
- `components/operator/brain/graph-context.tsx`: source-derived business context and drill-down controls.
- `components/operator/brain/graph-canvas.tsx`: canvas lifecycle and controls.
- `components/operator/brain/graph-engine.ts`: drawing, camera, pointer interaction and idle suspension.
- `components/operator/brain/graph-layout.worker.ts`: off-thread natural layout.
- `components/operator/brain/brain-storage.ts`: validated local annotations and saved study drafts.
- `app/brain-graph.css`: scoped layout, graph and responsive styles.
- `tests/unit/operator-brain-graph.test.ts`: fixture coverage, endpoint integrity, draft preservation, directed evidence boundaries and absence of invented outcomes.

Current browser evidence is in `reports/operator-ui/brain-obsidian-check.json`, with touch checks in `brain-touch-check.json` and context/full-screen checks in `brain-context-check.json`. Screenshots use the `brain-obsidian-` and `brain-context-` prefixes. `brain-graph-check.json` records the previous SVG implementation's checks, not the current renderer.

The pre-change SVG baseline and first canvas run both measured approximately 16.7ms at the 95th percentile in the local headless browser. The graph stage shrank from 1,289 DOM elements for 185 visible business records to nine for all 308 records. This supports reduced rendering overhead, not a claim of a measured frame-rate improvement on every device. Local demo only; live connectors, production persistence and agent execution remain separate integration work.
