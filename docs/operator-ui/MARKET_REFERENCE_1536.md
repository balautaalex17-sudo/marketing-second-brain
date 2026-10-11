# Market reference replication

Superseded in part by the user's 2026-10-04 follow-up: [Unified Research browser](RESEARCH_UNIFIED_BROWSER.md) now governs the shared Market/Competitors frame, route tabs, always-visible Market chart and reachable selected detail. The earlier screenshot geometry and local checks below remain historical evidence.

Recorded 2026-10-04. The user's latest 1536 × 1024 screenshot governs Market only. It supersedes the earlier Market spacing and font choices; Customers and other routes retain their current implementation. Shared Manrope and the 208px workspace architecture remain intact outside this exception.

## Authority and implementation

The user-pinned reference is `C:/Users/cycla/AppData/Local/Temp/codex-clipboard-186253d5-2d3a-46eb-9081-4462b37aaa42.png`. It is design evidence, not shipping artwork. Reference geometry is scoped by `app/market-reference.css`; the Market branch in `components/operator/research/layout.tsx` uses the existing Sidebar primitives. `components/operator/research/market-workspace.tsx` routes Market to `reference-market-workspace.tsx` and continues to reuse the existing Customers view.

The Market-only Inter variable font is hosted at `public/fonts/market-inter.woff2`, registered as `MarketInter`, with its license at `public/fonts/Inter-OFL.txt`. Thin inline SVG icons come from `market-reference-icons.tsx`. No generated composition or shipping raster asset was added.

## Geometry and responsive behavior

| Reference element | Implemented value at 1536 × 1024 |
| --- | --- |
| Frame | 16px corners; margins 12px 13px 16px; height `calc(100dvh - 28px)` |
| Navigation/header | 196px rail; 48px breadcrumb header |
| Main heading | 32px, weight 700 |
| Metrics | Four cells; 76px strip |
| Chart | 380 × 110px |
| Detail | 380px track; 19px title |
| Findings | Seven columns; 10.7px type; 39px minimum rows, 48px first row |
| Scroll owner | Findings body only; page, shell and detail remain fixed |

At 1700px and above, the right track becomes 30% of the board and row minimum height is 41px. Between 1351px and 1450px, the right track is 340px. At width ≤1350px or height ≤860px, the chart/detail track is hidden until a signal opens in a full-workspace detail overlay. Category options remain available in the filter menu. At ≤767px, the frame inset is 6px, metrics form two columns and findings become labelled records.

## Records and controls

`market-reference-data.ts` contains UI-only illustrative signals and the reference trajectory. The sample footer and chart accessibility labels identify the fixture. These records are not inputs to the research engine.

Connected Market maps saved claims, available evidence records, limitations, opportunities and retrieval dates. Supporting and contradicting counts use the available linked records; unavailable references remain visible. Missing Direction, Impact and confidence fields stay Not assessed. Connected chart values are saved finding counts by research cycle, with an empty state when no series exists.

Category chips, text search, impact/confidence filters, reset, selected detail, browser Back, close, evidence/opportunity inspection, workspace search and existing navigation are functional. The Customers scope remains reachable through existing URL state and the filter menu. Refresh requests saved data, keeps the last research-cycle timestamp and announces its status separately. New investigation and Launch investigation open existing governed preflight; they do not execute a live run or authorize spend.

## Verification and retained evidence

The final production build including TypeScript, scoped lint and 36 focused offline tests passed. The final stable browser rerun passed at 1536 × 1024, 1920 × 1080, 1280 × 800 and 390 × 844, plus the narrow desktop and phone detail states. The report records nine interaction groups, no horizontal overflow and no runtime errors. Disposable extra findings confirmed that only the findings body scrolls. The four implementation findings from the finish review were resolved before documentation.

Durable report directory: `reports/operator-ui/market-reference-1536/`.

- Final browser report (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference-1536/verification.json`)
- 1536px reference capture (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference-1536/desktop.png`)
- 1920px capture (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference-1536/user-1920.png`)
- 1280px capture (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference-1536/user-1280.png`) and detail (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference-1536/user-1280-detail.png`)
- Phone capture (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference-1536/mobile.png`) and detail (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference-1536/mobile-detail.png`)
- Comparison (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference-1536/comparison.png`), overlay (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference-1536/overlay.png`), difference image (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference-1536/diff.png`) and difference report (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference-1536/diff-report.json`)

Pixel difference statistics diagnose geometric and rendering differences; they are not a perceptual pass score. Local UI checks do not establish hosted persistence, live provider execution, source quality, accessibility certification or business outcomes. No production deployment, business write or spend was part of this change.

Current design authority is also captured in [DESIGN.md](../../DESIGN.md), [the design sidecar](../../.impeccable/design.json) and [the scoped surface brief](../../.impeccable/surfaces/market-customers.md).
