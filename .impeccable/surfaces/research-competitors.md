---
version: 2
slug: "research-competitors"
primary_target: "components/operator/research/competitor-workspace.tsx"
related_targets:
  [
    "components/operator/research/competitor-data.ts",
    "components/operator/research/layout.tsx",
    "components/operator/research/workspace.tsx",
    "app/competitor-workspace.css",
    "app/market-reference.css",
    "app/market-workspace.css",
    "app/workspace-consistency.css",
    "app/layout.tsx",
  ]
---

# Research Competitors workspace

## Current shared Research browser, 2026-10-04 follow-up

The user's follow-up unifies Competitors with Market in `.rd-research-browser`: two route tabs, Inter, one 196px navigation rail and 48px top header. The application fills the viewport with zero outer margin, radius, border and shadow; simulated Mac window controls are removed. This supersedes the reference-only frame and 58/42 split below.

Competitors reuses Market's title/actions hierarchy, a four-cell summary strip across its primary track, then analysis tabs, filters and table. The selected company uses the shared 380px detail track, 340px at 1101–1450px and 30% from 1700px. Above 1100px detail stays visible regardless of height and scrolls internally. At ≤1100px row selection opens a contained detail overlay with close/back. The phone page stays fixed and the competitor table scrolls inside it. Date range sits beside Add competitor so it remains available on phones.

Saved-record projection, illustrative profiles, URL selection, analysis views and existing governed workflows remain unchanged. Current local evidence and review status: [Unified Research browser](../../docs/operator-ui/RESEARCH_UNIFIED_BROWSER.md).

## Historical reference extension

The records below describe the earlier accepted implementation; the shared browser contract above now governs its frame and responsive geometry.

2026-10-04. Mode: Operate. Ordinary extension of the incumbent Market visual system. Preserve PRODUCT.md, DESIGN.md and `.impeccable/design.json`; this composition belongs to Competitors only.

Local preview: [Research → Competitors](http://127.0.0.1:4312/preview/research?tab=competitors).

## Direction contract

**THESIS:** Reproduce the supplied Competitors reference at 1536 × 1024 with its dense primary table and persistent company intelligence. The reference owns composition; the existing Market implementation owns materials and shared controls.

**OWN-WORLD:** Existing locally hosted Inter (`MarketInter`), white/off-white neutral ground, cool gray navigation, charcoal controls, thin borders, small rounded surfaces, understated tabs and labelled semantic badges. Market and Competitors share the same font declarations and one block of background, primary/secondary text and focus token overrides in `app/market-reference.css`. Reuse shadcn/Radix and Lucide; add no visual world, dependency or global token scale.

**STORY:** Scan the overview, search/filter the company set, select a competitor, inspect its complete intelligence and linked evidence, then use the existing governed record workflows. Illustration stays distinct from saved evidence, and unavailable analytics stay visible as Unknown or Not assessed.

**FIRST VIEWPORT:** A 196px rail and 50px breadcrumb header frame approximately 58/42 primary/detail tracks with an 8px gap. Both panels end at y=1008 on the 1536 × 1024 viewport. The document does not scroll there. The primary panel holds the exact requested title/subtitle, seven tabs, four equal metrics, filters, ten table rows and pagination. The right panel holds company identity, intelligence tabs, description, four KPIs, traffic chart, strengths/weaknesses, recent moves and implications.

**RESPONSIVE:** Keep both tracks at 1280 × 800 with internal table/detail overflow. Below 1200px, stack panels and permit document scrolling. Phones use two-column metrics, horizontal table/tab scrolling, stacked detail sections and the existing navigation drawer. At 390px the body and document remain 390px wide; hidden table labels stay contained.

**FORM:** User-pinned reference, implemented with existing components and authored CSS/SVG. Preserve search, filters, ten-row pagination, selection/history/deep links, date range, chart metrics, More intelligence/evidence, Add/Edit, Record finding, Create opportunity, Review status and sample recovery. Existing save and permission workflows remain authoritative. No new provider or persistence path is introduced.

## Data and finish boundaries

Twelve preview-only illustrative profiles supply the reference presentation; the first ten are the requested companies. Saved profiles are projected from their own fields and ID-linked findings, with no name-based fixture merge. Missing metrics remain Unknown and missing assessments remain Not assessed. Evidence IDs are retained; move ordering uses valid observed-date/update-date fallback. Screenshot analytics are not business evidence.

[Implementation and durable local evidence](../../docs/operator-ui/COMPETITORS_REFERENCE.md) cover the source mapping, responsive geometry, interactions and data boundaries. [Computed styling evidence](../../reports/operator-ui/competitors-reference/font-verification.json) confirms that current Market and Competitors load the same MarketInter family and share the four shell tokens. Global system files remain untouched by this extension.

Production build/full TypeScript and scoped lint passed. The 31 focused offline tests passed before the final CSS-only font/token correction; their presentation logic is unchanged. All 46 isolated local browser checks reran after that correction and passed; final capture assertions are separate. Required final captures: [1536 × 1024](../../reports/operator-ui/competitors-reference/desktop.png), [1280 × 800](../../reports/operator-ui/competitors-reference/desktop-1280.png), [390px phone](../../reports/operator-ui/competitors-reference/mobile.png). [Validation](../../reports/operator-ui/competitors-reference/validation.json) retains the checked snapshot.

The [fresh final full review](../../reports/operator-ui/competitors-reference/final-review.md) returned **ship**, with no material fixes, after inspecting current source and all three final captures. It covers the shared Market font/token correction and drawn Linear mark, superseding the earlier icon-only verdict. The reviewer inspected reports and sampled source rather than independently rerunning verification. Preexisting DESIGN.md drift between the pinned MarketInter exception and later Manrope supplements is reported and preserved; current Market source governs this extension.

No shipping raster, deployment, live provider run or hosted persistence was established. Accessibility remains a target with locally checked focus/navigation behavior, not certification; 200% zoom and every keyboard state were not established. The supplied original reference is session-bound; saved screenshots are implementation evidence.
