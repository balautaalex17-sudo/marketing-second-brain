# Competitors reference workspace

Superseded in part by the user's 2026-10-04 follow-up: [Unified Research browser](RESEARCH_UNIFIED_BROWSER.md) now governs Market/Competitors' shared frame, route tabs, title/summary rhythm, detail tracks and phone inspection. The earlier reference composition and verification below remain historical evidence.

2026-10-04. Mode: Operate. Local implementation, without deployment.

Local preview: [Research → Competitors](http://127.0.0.1:4312/preview/research?tab=competitors).

Competitors follows the user's supplied 1536 × 1024 composition as an extension of the existing Market visual system. The reference controls the two-panel geometry and density; current Market sources control the font, palette and shared primitives. The existing global [design record](../../DESIGN.md) and [design sidecar](../../.impeccable/design.json) are preserved.

## Composition and shared styling

The desktop uses a 196px navigation rail, 50px breadcrumb header and approximately 58/42 primary/detail split, implemented as 57.8/42.2 fractional tracks with an 8px gap. Both panels start at y=50 and end at y=1008 on the 1536 × 1024 capture. The document stays within that viewport; the table body owns overflow. The primary panel contains the title and exact requested subtitle, seven workspace tabs, four equal summary cards, search and type filters, the dense competitor table and pagination. The selected company's intelligence remains beside it.

Market and Competitors load the existing locally hosted Inter asset through the `MarketInter` family. A single shared selector in [Market reference styles](../../app/market-reference.css) supplies both shells' background, primary text, secondary text and focus tokens. The existing [Market theme](../../app/market-workspace.css), [workspace consistency styles](../../app/workspace-consistency.css) and [Research layout](../../components/operator/research/layout.tsx) supply the remaining neutral tokens, navigation and primitives. Computed font and token evidence (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/competitors-reference/font-verification.json`) confirms the same loaded family and those four token values on both routes.

Competitors retains the reference's dense surface-specific scale: a 34px heading, 23px summary values, 19px profile metrics, 12–15px reading text and smaller table metadata. Thin borders, 6px panel/card corners, restrained semantic badges, underline tabs and dark actions preserve the established material character. Existing shadcn Button/Input, Radix tabs/popovers/dialogs and Lucide controls are reused. Company marks and charts use inline SVG; Linear's mark is drawn geometry. No dependency or shipping raster was added.

At 1280 × 800, both columns remain visible with internal table/detail overflow and tighter controls. Below 1200px, the panels stack and document scrolling resumes. Phones use two-column metrics, horizontally scrollable tabs and table, stacked intelligence sections and the existing navigation drawer. The contained visually hidden Actions header does not widen the body: final capture assertions (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/competitors-reference/capture-verification.json`) record a 390px document and body.

## Functional behavior

- Search matches company name, domain and recorded key move. All / Direct / Indirect / Emerging filters and ten-row pagination update the visible results and selected detail.
- Overview, Comparison, Positioning, Content, Traffic, Features and Go-to-market contain working views. Selecting a row updates the complete profile, metrics, chart, strengths, weaknesses, moves and implications.
- Detail tabs expose Overview, Strategy, Content, Traffic and Features. More exposes Positioning, Pricing, Go-to-market, Campaigns, Funding, Hiring and evidence inspection. Date range changes the traffic window and move cutoff; the chart selector changes its metric and units.
- Existing URL state retains selection, search, type, page, workspace/detail tabs and range. Browser Back restores prior selection. Existing Add, Edit, Record finding, Create opportunity, Review status and sample-reset workflows remain available through the governed Research editors.
- Inspection dialogs support Escape and return focus to their trigger. Keyboard focus remains visible. These local checks establish behavior, not accessibility certification.

## Data boundaries

Preview contains twelve explicitly illustrative profiles. Its first page preserves the ten requested names: Notion, Coda, ClickUp, Asana, Linear, Obsidian, Roam Research, Anytype, Tana and Afforai. Microsoft Loop and Evernote occupy the second page. The overview's 12 / 5 / 3 / 7 values, traffic series, company analytics, moves and narrative are screenshot fixtures, not live research findings.

[The presentation adapter](../../components/operator/research/competitor-data.ts) projects each saved competitor solely from its own fields and findings linked by record ID. A saved company named Notion does not acquire the preview Notion's analytics. Unbacked share, visits, growth, revenue and traffic history stay Unknown; type and threat stay Not assessed. Missing intelligence stays unrecorded rather than receiving generated claims.

The adapter retains profile and linked-finding evidence IDs, orders moves newest first by a valid observed date with update-date fallback for sorting, and derives a company domain only from a valid HTTP(S) source URL. [Three regression tests](../../tests/unit/competitor-presentation.test.ts) cover the same-name fixture boundary, chronology/evidence retention and non-web domain handling. Existing permissions and persistence paths are reused; live writes were not tested.

## Implementation map

| File                                                                                 | Responsibility                                                 |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| [Competitors workspace](../../components/operator/research/competitor-workspace.tsx) | Table, selection, filters, tabs, chart and inspections         |
| [Competitor data](../../components/operator/research/competitor-data.ts)             | Isolated preview profiles and saved-record projection          |
| [Competitors styles](../../app/competitor-workspace.css)                             | Reference geometry, density and responsive overflow            |
| [Market reference styles](../../app/market-reference.css)                            | Existing font and shared Market/Competitors token declarations |
| [Research layout](../../components/operator/research/layout.tsx)                     | Existing rail, breadcrumb, date range and mobile navigation    |
| [Research workspace](../../components/operator/research/workspace.tsx)               | Existing data, editors, permissions and save workflow          |
| [Root layout](../../app/layout.tsx)                                                  | Scoped stylesheet loading                                      |

The [surface brief](../../.impeccable/surfaces/research-competitors.md) retains the route-specific direction without turning reference geometry into global design tokens.

## Verification and review

Validation (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/competitors-reference/validation.json`) records the final production build/full TypeScript and scoped lint. The 31 focused offline unit tests passed across four files before the final font/token correction, which changed CSS only: [competitor presentation](../../tests/unit/competitor-presentation.test.ts) (3), [Research workspace](../../tests/unit/research-workspace.test.ts) (12), [Research presentation](../../tests/unit/research-presentation.test.ts) (10) and [Research sample](../../tests/unit/research-sample.test.ts) (6). All 46 isolated browser checks (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/competitors-reference/verification.json`) reran after that correction and passed with zero recorded runtime errors. They cover filtering, selection/history, pagination, deeper intelligence, range/metric controls, dialog focus, sample Add/Edit, existing finding/opportunity/status actions, recovery and responsive navigation. Final capture assertions are a separate check, not another 46-check run.

Final implementation captures: 1536 × 1024 desktop (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/competitors-reference/desktop.png`), 1280 × 800 desktop (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/competitors-reference/desktop-1280.png`) and 390px phone (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/competitors-reference/mobile.png`). The browser capture style hides the Next development indicator; production application code does not hide it. The single detector report (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/competitors-reference/design-detection.json`) retains advisory typography, color and radius findings for this reference-constrained extension.

The fresh final full review (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/competitors-reference/final-review.md`) returned **ship** with no material fixes after inspecting current source and all three final captures. It covers the shared Market font/token correction and drawn Linear mark, superseding the earlier icon-only verdict as the current visual review. The reviewer accepted the reference composition, actual MarketInter/cooler neutral ground and responsive overflow. It sampled source and read verification reports; it did not independently rerun the checks.

The reviewer noted preexisting documentation drift: DESIGN.md's pinned Market exception records MarketInter, while later supplements still describe Manrope. This extension uses the verified current Market declarations and preserves those global records rather than reconciling unrelated history.

Hosted persistence, live analytics/providers, real competitor intelligence, business outcomes, 200% zoom, every keyboard state and accessibility certification remain unverified. No deployment was performed. The original user attachment is session-bound; the local captures above are durable implementation evidence, not an archived copy of that reference image.
