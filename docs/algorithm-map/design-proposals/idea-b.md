# Option B: a vertical responsibility map with semantic zoom

Keep `deep-data.mjs` as the single authored source. It already contains the substantive contract: 30 modules, six fields per step, explicit failure routes, source links, and implementation status. Keep the registry’s 1,122 addressable items (30 modules, 180 steps, and their nested fields) so every detail remains reachable. Replace the current light SVG presentation with a Mermaid-like renderer that has a `#181818` canvas, `#333` rounded boxes, centered white labels, thin `#888` directional arrows, and dotted gray links for shared controls.

## Geometry and zoom

The first view is a mostly vertical spine: Goal → Context → Diagnose → Select → Prepare → Approve → Execute → Measure → Review → Learn. Put Knowledge & history and Governance as narrow side rails, with dotted links into every stage. Keep the learning return loop on the left edge so it does not cross the main spine. This makes the next action obvious at a glance and keeps branching vertical rather than producing a wide “spider” graph.

Use camera based semantic zoom, not duplicated pages. At 100%, show only the ten stage boxes and the two side rails. At the next level, a stage box unfolds into its module boxes; the stage remains as a breadcrumb and its incoming/outgoing arrows stay aligned. At the module level, show six numbered step boxes in one vertical column. At the step level, split the authored fields into a small five box flow: Input → Operation → Check, then YES → Output and NO → Failure route. The zoomed child is rendered inside the selected parent’s rectangle, while adjacent nodes become dim reference links. A persistent breadcrumb, minimap, and “why this is here” caption prevent disorientation. Labels should shorten at outer levels and reveal the full text only after the box has enough screen area.

## Responsibility routing

Every step displays a compact responsibility rail, using four small badges with fixed meanings:

- Code executes deterministic access checks, schema validation, hashing, state transitions, retries, receipts, score calculations, and stop enforcement.
- Human approves authority-sensitive choices: rights, consequential facts, launch, spend, claims, result interpretation, and promotion of lessons.
- Cheap AI may extract, classify, summarize, translate, format, find candidate evidence, and generate three independent proposals. It cannot change evidence state or grant authority.
- Strong AI may compare evidence, diagnose, explain tradeoffs, critique failure cases, and draft bounded plans. It remains advisory and cannot approve, spend, publish, stop enforcement, or override a gate.

For candidate generation, dispatch three isolated cheap-AI generators with the same frozen context and different prompts or sampling seeds. Deduplicate and validate their outputs, then pass the surviving candidates to one strong-AI critic for missing assumptions, risks, and testability. The deterministic planner remains the only ranker: eligibility gates first, then the existing information/commercial/confidence/cost formula, stable tie rules, and explicit BLOCKED results. AI feedback is evidence attached to a candidate, never a replacement score. A human still approves the exact selected version before execution.

## Honest status and execution detail

Render each module’s existing status as a small label: Implemented, Design, Blueprint, Integration gated, or Production gated. Separate “implemented deterministic source logic” from “workflow composition” and “live connector” status so a polished node never implies a working integration. At step zoom, show source paths, input, rule, check, success output, failure route, and the status inherited from the module. Keep execution states such as draft, ready-for-review, approved, requested, confirmed, unknown, stopped, and blocked visible in the relevant branches.

Build this as a data-driven renderer over the existing `stages`, `modules`, `steps`, and registry objects. Add only presentation metadata: responsibility badges, zoom bounds, rail membership, and edge kind. Keep the deterministic planner and execution gates untouched. The cost is a renderer rewrite and careful hit-testing for nested coordinates; the benefit is one consistent graph from overview through field-level detail. Dark monochrome styling improves focus, while badges and status text add necessary density. On small screens, hide secondary captions first and preserve the spine, arrows, breadcrumb, and gate state.
