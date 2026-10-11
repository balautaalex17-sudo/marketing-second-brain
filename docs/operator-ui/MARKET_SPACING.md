# Market spacing and shared workspace styling

2026-10-04. Local implementation of the user's spacing, consistency, attached component and test-data request. This supersedes the compact geometry in MARKET_REFERENCE_LAYOUT.md.

## Result

Market keeps its summary, filters, findings and evidence inspector, with a 208px rail, larger 12–14px interface text, 24px section gaps, clearer filter/search separation and usable phone controls. The latest follow-up moves the activity card into the findings column, directly above Investigation record. Its lines now use smooth monotone interpolation. The selected-finding inspector remains in a 336px right column at wide desktop widths; laptop and narrower screens stack that context. All Research views now use the light rail and active-view labels. Knowledge, Strategy, Production, Overview and all WorkspaceShell routes now reuse the actual Market sidebar, breadcrumb and rounded frame, in addition to its Manrope font, neutral palette and control spacing. Their content layouts and workflows stay intact. Strategy and Work retain their subviews; knowledge search and agent roles are available in Workspace tools. Login, signup and onboarding use the same brand, typography and form controls.

## Component and data

The existing project already supports TypeScript, Tailwind and shadcn aliases, with reusable primitives in components/ui and styles in app. The supplied component is implemented at components/ui/area-chart-1.tsx and used by components/operator/research/market-workspace.tsx. It preserves the multi-series area report, legend and metric rows, adapting security-incident text to saved research counts. Reaviz and Framer Motion are installed. Lucide replaces custom icons; no stock imagery is appropriate or required for this analytical card.

The card accepts typed series, metrics, title and sample status. The browser-only chart loads on demand, identifiers are unique per instance, dates are deterministic UTC, invalid values are omitted instead of zeroed, and empty/one-cycle states explain insufficient history. Reduced motion disables series animation. Chart data is also available as a semantic table. The source examples use [Reaviz](https://github.com/reaviz/reaviz) and [Motion reduced-motion guidance](https://motion.dev/docs/react-use-reduced-motion).

The preview includes eight Market/Distribution findings, six Customers/Offer findings, sixteen source records and six dated research cycles. Fixtures include different finding kinds, opposing sources, missing knowledge and links to existing proposals. Every record is illustrative, not an observed business result. Execution stays disabled, spend is zero and provider receipts are absent. Connected business loaders do not import these fixtures.

## Changed files

- components/ui/area-chart-1.tsx: supplied report composition adapted to research.
- components/operator/research/market-workspace.tsx and app/market-workspace.css: history integration and readable Market layout.
- app/workspace-consistency.css, app/layout.tsx, components/operator/workspace-frame.tsx, components/operator/workspace-shell.tsx and research/layout.tsx: shared frame, responsive navigation and theme.
- components/operator/intelligence/workspace.tsx, research/workspace.tsx and research/engine-overview.tsx: retain content controls and apply light portals.
- components/auth/auth-card.tsx and app/onboarding/page.tsx: consistent account-entry screens.
- lib/research-engine/sample.ts and sample-findings.ts: richer preview records and dated history.
- tests/unit/research-sample.test.ts, market-workspace.test.ts, research-presentation.test.ts and research-intelligence.test.ts: data integrity and scope boundaries.
- package.json and package-lock.json: requested chart dependencies.

## Verification

Final local production build, full TypeScript, scoped lint and documentation validation pass. All 65 focused tests pass. The compiled app passes 28 browser checks: nine Market/Customers interactions plus nineteen shared-frame, contextual navigation, tools, keyboard search, mobile search and viewport checks. The browser records have zero runtime/console errors; research checks made zero business API mutations. Captures cover 320/390/768/1280/1440/1600px as relevant, with no document-level horizontal overflow. Scrollable tabs and local record tables intentionally retain their own horizontal scrolling.

The original capture pass exposed a dark Briefing chart band, cramped laptop columns and a mobile Search/drawer handoff, all corrected. Final screenshots preserve text carets during hydration and wait for sample initialization. Strategy title checks explicitly distinguish the page title from its identically named section heading. The final production run verifies navigation without development rebuild timing.

Evidence: reports/operator-ui/market-spacing/verification.json and shared-frame-verification.json, with adjacent screenshots. Preview is running locally at http://127.0.0.1:4321/preview/research?tab=market . Authenticated business pages inherit the shared frame and pass build/type checks; no authenticated hosted-data session or production behavior was tested.

The mechanical design scan reported ten advisories, all palette/radius/type documentation matches rather than structural violations. Newly introduced chart colors and intentional inherited geometry are recorded in DESIGN.md. Impeccable's generated design sidecar predates DESIGN.md; refreshing it with its document command is a separate optional maintenance task.

The requested Font Pairing connector rejected its input schema twice and produced no usable pairing. Existing local Manrope was retained, using Designly typography guidance. No claim is made that the connector supplied the font choice.

## Boundaries

No deployment, real research, database seeds or production writes were performed. Sample cycles do not demonstrate market growth or business outcomes. Dependency audit reports existing Next.js advisories, including critical findings in the installed 16.3.1 framework; neither new chart dependency has a direct audit advisory. Framework security upgrades are outside this visual change.


## Activity placement follow-up

The card now precedes Investigation record in the actual document order for Market and Customers. The report uses Reaviz smooth/monotone interpolation. Updated production build/full TypeScript, scoped lint and documentation validation pass. Four browser scenarios pass at 1600px and 390px, confirming the card is in the findings column, directly precedes investigation records, draws curved SVG segments and still exposes six saved cycles. No console/runtime errors occurred. Evidence: reports/operator-ui/market-spacing/activity-placement-verification.json and activity-above-investigation captures. The existing in-app preview on port 4321 was refreshed.
