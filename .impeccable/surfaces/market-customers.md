---
version: 2
slug: "market-customers"
primary_target: "components/operator/research/market-workspace.tsx"
related_targets:
  [
    "components/operator/research/layout.tsx",
    "components/operator/research/engine-overview.tsx",
    "app/market-workspace.css",
    "app/market-reference.css",
    "components/operator/research/reference-market-workspace.tsx",
    "components/operator/research/market-reference-data.ts",
    "components/operator/research/market-reference-icons.tsx",
  ]
---

# Market and Customers workspace

## Current shared Research browser, 2026-10-04 follow-up

The user's follow-up replaces the simulated Mac frame and unifies Market and Competitors as two route tabs in one flat `.rd-research-browser` application. Use the existing Inter/neutral system, 196px navigation rail, 48px tab header and full viewport with zero margin, outer radius, border and shadow. Other routes, including Customers, retain their existing implementation.

Market's chart remains visible at every size. Selected detail persists beside findings above 1100px regardless of height; at ≤1100px it opens as a contained overlay with close/back. Findings and detail may scroll internally while the page stays fixed. On phones the chart sits above findings. Preserve all existing saved records, fixture labels, missing assessments and governed controls.

Both views use the same heading/actions rhythm, four-cell summary and 380px detail track; that track is 340px at 1101–1450px and 30% from 1700px. Competitors retains analysis tabs, filters and table, with date range beside Add competitor. Current evidence and review status: [Unified Research browser](../../docs/operator-ui/RESEARCH_UNIFIED_BROWSER.md).

## Earlier Market-only contract, 2026-10-04

THESIS: Reproduce the user's latest 1536 × 1024 Market screenshot. Its composition, compact type, exact copy and restrained surfaces govern Market only. This supersedes the earlier Market geometry and family below; Customers continues through the existing `MarketWorkspace` wrapper and retains its current implementation.

OWN-WORLD: White canvas, cool gray sidebar, charcoal controls, hairline borders, small labelled semantic badges, locally hosted Inter (`MarketInter`) and thin inline SVG icons. Shared Manrope and the 208px architecture remain in force elsewhere.

STORY: Scan external signals, select one, inspect evidence and implications, then review a bounded investigation through the existing governed preflight. Reference signals, metrics and the six-month trajectory are explicitly labelled UI fixtures. Connected rows map available saved records, disclose unavailable evidence references and leave missing Direction, Impact and confidence assessments visible as Not assessed.

FIRST VIEWPORT: A 196px rail inside a 16px rounded frame, shell margins of 12px 13px 16px and height `calc(100dvh - 28px)`, 48px breadcrumb header, 32px title, 76px four-cell metric strip, 380 × 110px chart and 380px detail track. Findings use 10.7px type and 39px minimum rows, with a 48px first row. The page and detail stay fixed; only findings rows scroll.

RESPONSIVE: At widths of 1350px or less, or heights of 860px or less, show the findings first and open selected detail as a full-workspace overlay. Phone treatment begins at 767px: 6px frame inset, two-column metrics and labelled finding records. Category options and Customers remain reachable through the filter menu. At 1700px and above, the right track is 30% of the board.

FORM: The user-pinned reference supplies authority; no generated alternative is used. Search, category/assessment filters, reset, selection, Back, detail close, evidence/opportunity inspection and existing navigation are functional. Refresh requests saved data and announces a separate status while preserving the research-cycle timestamp. New investigation and Launch investigation open existing governed setup, preserving approval, execution and spend boundaries.

FINISH: Production build including TypeScript, scoped lint, 36 focused tests and the final stable browser rerun passed. Four viewport captures plus 1280px/phone detail captures show fixed page/detail regions, findings-only scrolling and no horizontal overflow or recorded runtime errors. This is local UI verification; it establishes no hosted persistence, live execution, source quality or business outcome. Current evidence and reference provenance: [Market reference replication](../../docs/operator-ui/MARKET_REFERENCE_1536.md).

## Historical direction

The following records preserve earlier accepted decisions. The current Market contract above takes precedence within its scope.

2026-10-04. User-pinned light redesign based on the supplied Market reference. This direction supersedes the earlier graphite palette for Market and Customers. The other Research views retain their current implementation while the broader redesign progresses.

One Market navigation destination contains accessible Market / Customers tabs. Both use the same rounded desktop frame, local Manrope, restrained neutral palette, shared summary, dense findings table and source-led context panel. Mission configuration, process and limits remain inspectable through progressive disclosure. On phones, table rows become structured records and the detail panel follows the findings.

The latest instruction is to copy the uploaded layout exactly. Use the 164px rail, 30px breadcrumb, heading with an inline scope switch, left summary/filter/seven-column table and a 312px right history/inspector column. Mission controls move into disclosure below the main composition. Geometry is checked at the image's 1280 x 853 viewport.

The tabs change research scope, not record identity. Explicit task capabilities determine which saved claims appear. Claims, source evidence, research interpretation, limitations and proposed tests remain distinct. History plots contain only actual saved cycle counts; one cycle does not establish a trend. Direction, impact and confidence columns are explicitly unassessed when their fields do not exist. The sample's missing market findings stay empty.

Tab-specific search, segment/type filters and selection use the existing URL state mechanism. Existing customer URLs remain supported. Browser Back restores scope; exact source/opportunity links reuse the current governed inspector and preflight. Dialogs, command menu and mobile navigation inherit the light tokens. No new dependency or provider execution path is introduced.

Authority: the user's light Market screenshot and explicit instructions to combine Market and Customers and then copy the screenshot layout exactly. Current evidence is recorded in `docs/operator-ui/MARKET_REFERENCE_LAYOUT.md`. Current captures live in `reports/operator-ui/market-reference`; earlier composition remains in `reports/operator-ui/market-customers`.

## Latest spacing and data follow-up, 2026-10-04

The user's latest request supersedes the exact compact geometry above: improve readability and spacing, match other workspaces and integrate the supplied chart with test data. Use the 208px rail, 24px content rhythm, 336px report/inspector column from 1400px and readable table controls. Narrow layouts stack supporting context; phone findings remain structured rows. Area-series counts come from actual passed research records; preview adds six explicitly illustrative cycles and populated Market/Customers fixtures. The broader light styling is now authorized. The latest pinned screenshot also governs the actual shared sidebar and page frame across the app, implemented with WorkspaceFrame.

## Market refinement, 2026-10-04

Mode: Operate. Latest scope is the Market destination, including its Customers subview; other surfaces retain their current appearance. Use functional Lucide icons, filter counts and consistent native disclosure headers inspired by 21st.dev's Origin UI example. Direction and Impact remain explicitly Not assessed. Adapt findings and the summary using available container width, with 44px phone scope/evidence controls. Preserve sample honesty, sources, existing URLs and governed execution. Current evidence: docs/operator-ui/MARKET_POLISH.md and reports/operator-ui/market-polish.

