# Blender Business cabinet

The 2026-09-17 [connected design](CONNECTED_DESIGN.md) now uses this asset in the authenticated Nexas Work workspace. The account-backed implementation supersedes the demo-only scope below; the original asset and interaction history remains preserved.

2026-09-06. Local demo route: `/demo/fieldwork/brief`.

## Scope and design

The user approved a coherent 3D Business cabinet, beginning with the master cabinet and a working Offers compartment. A subsequent request combined the small cabinet and separate section menu into one wide navigator. The larger model and eight section controls share a panel above the records, with an explicit Open state and integrated record shortcuts. At desktop widths, the controls follow the physical drawer order. Narrower previews put the full-size model above a compact grid; phones keep all section controls visible while the 3D model is collapsed. Section links remain available for keyboard use and model-loading failure.

The cabinet was built through the connected Blender MCP in Blender 4.2.2 LTS. An isolated scene preserves the user's pre-existing scene; `before-cabinet.blend` retains the initial workspace and is ignored by Git. The model uses bevelled ceramic panels, brushed-metal handles/trays, and blue/lavender drawer fronts. No Higgsfield generation was needed for this model.

The arbitrary ribbon sculpture and its obsolete CSS were removed. Offer facts remain in readable HTML, with the kit contents and a record link replacing the decorative art.

## Interactions and evidence

- Hovering or focusing either a section control or a drawer previews that drawer. Selecting it opens the matching Business section and extends its tray. The readable control highlights and reports Open.
- Actual records with supplied information, or local draft records, produce paper cards inside their drawers. Empty templates do not imply supplied business information.
- Open drawers lift their cards into view. The Offers card and its HTML counterpart open the real offer record, including details, connections, evidence, and the existing draft editor.
- Adding an offer creates a cabinet card; draft edits retain their labels and browser persistence. Source facts are not promoted or replaced.
- Other drawers navigate their existing section records. No separate simulated ledger, planning engine, comparison tool, or execution function was added.
- All original prices, source excerpts, unknowns, and factual counts remain. Decorative ordinals remain removed.

## Runtime and assets

- `design/business-cabinet/business-cabinet.blend`: editable Blender source.
- `design/business-cabinet/build_cabinet.py`: reproducible geometry, materials, camera, lighting, and export script. It creates a fresh isolated scene; adjust ROOT when using a different checkout.
- `public/models/business-cabinet.glb`: exported model, approximately 1.03 MB, with independent named drawer nodes.
- `public/models/business-cabinet.png`: Blender-rendered loading/fallback poster.
- `components/operator/business/business-cabinet.tsx`: visibility, reduced motion, phone expansion, fallback, and record links.
- `components/operator/business/cabinet-scene.tsx`: lazy-loaded React Three Fiber scene, Three.js model loading, pointer selection, resource cleanup, and data-driven record cards.
- `components/operator/business/business-workspace.tsx`: cabinet data and existing Business navigation.
- `app/business-cabinet.css`: unified wide navigator, larger model, narrow-preview grid, and expandable phone model.
- `app/layout.tsx`, `package.json`, `package-lock.json`: scoped styling import and pinned Three.js/Fiber dependencies.

Movement runs in the browser against the exported drawer nodes; no fake animation values are presented as business metrics. Three.js objects are held in refs and updated through their own setters. Rendering is on demand, stops when settled, and is suspended while offscreen or the document is hidden. Reduced motion immediately applies the selected pose. The 3D module mounts on visibility; phones initially show the compact header and load the cabinet on expansion. The model does not replace the accessible section links.

## Validation

- Production build and targeted ESLint pass.
- Direct clicks on the 3D Offers drawer and lifted record open the correct section and record.
- Rendered closed/open cabinet images differ; reduced-motion idle captures are stable.
- Offer editing, reload persistence, original-price preservation, cabinet draft labels, and evidence inspector pass.
- New offer drafts appear in the cabinet and survive reload. All eight section links and honest empty drawers pass.
- Summary, record, and evidence inspector fit 1440, 1067, 768, 390, and 320px widths. Phone expansion and collapse pass.
- A deliberately blocked GLB request falls back to a poster while section navigation remains usable.
- No unexpected page errors were observed. The existing Overview route still opens.

Evidence: `reports/operator-ui/business-cabinet-check.json`, `screenshots/business-cabinet-1440.png`, `screenshots/business-cabinet-offers-1440.png`, and `screenshots/business-cabinet-390.png`.

The unified layout has separate evidence in `reports/operator-ui/business-cabinet-unified-check.json` and `screenshots/business-cabinet-unified-1440.png`, `business-cabinet-unified-768.png`, and `business-cabinet-unified-390.png`. The original cabinet report describes the earlier sidebar layout.

Unified-layout validation passed: build, targeted ESLint, documentation validation, direct 3D Offers selection, keyboard drawer preview/activation, all eight section routes, record/evidence shortcuts, search clearing, five viewport widths, phone deferred loading, reduced motion, and failed-model navigation. The first browser check used the textbox role for a search input; correcting the check to searchbox resolved its timeout without a product change.

The initial animation test sampled two images after motion had finished. It was corrected to compare the closed and opened cabinet. The React immutability check was resolved by keeping mutable 3D handles in refs and using Three.js setters, without disabling the rule.

This is local demo work. No authenticated persistence, deployment, provider action, or source publication occurred.
