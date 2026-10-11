# Unified Research browser

2026-10-04, local implementation. The user requested a visible Market chart and click result, one application with Market and Competitors tabs, and removal of the simulated Mac window. This supersedes the outer frame and responsive rules in [Market reference replication](MARKET_REFERENCE_1536.md) and [Competitors reference workspace](COMPETITORS_REFERENCE.md); their reference/data records remain historical evidence.

## Shared presentation

`.rd-research-browser` fills the viewport with zero outer margin, radius, border and shadow. The existing 196px navigation rail and 48px header hold two route links, Market and Competitors. Both use locally hosted Inter (`MarketInter`), the current neutral tokens and the same page title/actions rhythm. The global Manrope system and other workspace surfaces remain in their existing scope.

Competitors places its four-cell summary across the primary track, followed by analysis tabs, search/filter controls, table and pagination. Date range sits beside Add competitor and stays available on phones. Both views use a 380px right detail track, 340px at 1101–1450px and 30% at ≥1700px.

Market's chart stays visible at every size. Above 1100px, selected Market/company detail remains beside its list regardless of height. At ≤1100px, selection opens an overlay within the workspace with close/back. Detail may scroll internally so short windows retain every section. The document stays fixed; findings and competitor table regions own their overflow. On phones, the Market chart sits above findings and the competitor table scrolls inside the application.

## Preserved records and workflows

The change reuses `components/operator/research/layout.tsx`, `reference-market-workspace.tsx`, `competitor-workspace.tsx`, `app/market-reference.css` and `app/competitor-workspace.css`. Existing source-backed projections, illustrative fixtures, missing-data labels, URL context, search/filtering, company analysis views, Add/Edit and governed research actions remain authoritative. Market's refresh still preserves the research-cycle timestamp. No provider, persistence or spending authority was added.

## Local verification

The browser report (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/verification.json`) passed after the reviewer repairs at 1536 × 1024, 1280 × 800, 1366 × 768 and 390 × 844 across both routes, with zero recorded runtime errors or document scrolling. It covers row selection/detail/close, top-route navigation, searches/filters, analysis tabs and the Add competitor dialog. The 19 focused tests passed.

Review identified retained detail scroll on new selection and covered phone controls remaining focusable. Keyed detail containers now reset selection scroll; phone inspection hides covered controls and focuses Close/Back after the selected detail renders. The focused keyboard/scroll check (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/keyboard-verification.json`) passed with the final focus implementation: repeated Enter, Shift+Tab, close/focus return and desktop selection-scroll reset on both routes. The fresh review and final addendum (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/review.md`) returned ship for the two reviewed repairs and resolved the focus-timing uncertainty. Final scoped lint and the full production build including TypeScript/static pages passed after focus hardening.

The completed build used two workers after a 15-worker page-collection attempt exhausted system memory. The reduced worker count was a temporary build environment workaround; no source configuration changed.

Captures in `reports/operator-ui/research-unified/`:

| Viewport | Market | Competitors |
| --- | --- | --- |
| 1536 × 1024 | Capture (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/market-1536.png`) | Capture (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/competitors-1536.png`) |
| 1280 × 800 | Capture (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/market-1280.png`) | Capture (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/competitors-1280.png`) |
| 1366 × 768 | Capture (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/market-1366.png`) | Capture (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/competitors-1366.png`) |
| 390 × 844 | List (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/market-390.png`), detail (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/market-390-detail.png`) | List (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/competitors-390.png`), detail (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-unified/competitors-390-detail.png`) |

These are local UI checks, not a claim of pixel-perfect matching, hosted deployment, live persistence, source quality or business outcomes.
