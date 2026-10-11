# Combined Market and Customers

2026-10-04. Local implementation of the user's light Market reference and request for one destination with two matching views.

The user's subsequent request to copy the supplied layout exactly supersedes the initial composition documented below. See [reference-matched layout, current screenshots and verification](MARKET_REFERENCE_LAYOUT.md). The captures below preserve the first combined implementation.

## What changed

Market is now the single navigation entry. Market / Customers tabs switch the scope within the same light, rounded application frame. Existing `tab=customers` URLs open the Customers view with Market selected in navigation. The two scopes retain their original contracts and saved record identities.

Both views share a compact research summary, finding-type and segment filters, search, a dense selectable findings table, explicit investigation records and a source-led detail panel. The inspector connects each finding to its cited/opposing sources, saved research interpretation, commercial implication, limitations, unknowns and opportunities sharing its evidence. Opportunity links inspect the existing candidate and proposed test. Source references open the existing evidence drawer.

The mission remains visible, with its context and orchestration available through disclosure. The existing research settings, command palette and bounded-run preflight adopt the light theme. Provider routing, permissions, consent, source allowlists, research allowances, persistence and proposal approval are unchanged.

## Data boundaries

- Market includes explicitly assigned market/distribution investigations. Customers includes customer/offer investigations. Keywords never assign scope.
- Counts derive from saved claims, unique available source records, scoped investigation gaps, shared evidence links and actual task states. Unavailable citations remain visible. No inferred impact score, direction arrow or confidence percentage is added.
- Coverage bars compare exact saved finding counts by capability. They do not represent completeness, confidence or measured demand.
- Source text previews preserve the first 480 characters, with full content available in inspection. Observations, source claims, interpretations, assumptions and predictions remain labelled.
- The sample contains one customer source claim and no Market findings. It is labelled illustrative, and running live research remains disabled by the existing preflight.

## Interaction and presentation

Tab-specific URL parameters keep search, filters and selected findings independent. Scope changes clear unrelated inspection/manual-record context while preserving the mission and planning cycle. Browser Back and keyboard arrow keys work with the tab control. Filtering out a selected finding updates the detail panel to a visible result or an explicit empty state.

Desktop uses a wide table beside a 310px context column. Intermediate widths stack the two regions. Phones render semantic table records as structured rows, stack the inspector and use the existing navigation sheet. Focus outlines, non-color claim labels and reduced-motion preferences are preserved.

The shared presentation model is memoized per run/scope, so search and selection do not rebuild its evidence relationships. The small coverage plot uses CSS. Evidence inspection and commands keep their existing lazy imports. No package was installed.

## Sources and licensing

Original layout/CSS and presentation adapter use the installed Efferd/shadcn foundation. Existing [shadcn Tabs, Table, Input and Button](https://github.com/shadcn-ui/ui) use MIT-licensed source; [Radix](https://github.com/radix-ui/primitives) supplies accessible tab/dialog behavior under MIT. Existing [Lucide icons](https://github.com/lucide-icons/lucide) use ISC. No paid reference asset, demo business data or new external component source was copied.

The uploaded Market image controls the composition. Earlier inspected [Dovetail research organization](https://dovetail.com/help/how-dovetail-is-organized/), [Attio record layout](https://attio.com/changelog/2026/record-page-redesign), [Steep reports](https://steep.app/blog/introducing-steep-ai) and [Vurto research dashboard](https://dribbble.com/shots/27300407-Vurto-User-Persona-Research-Dashboard) informed the source/context split. These are visual references, not redistributed components.

## Files

New: `components/operator/research/market-workspace.tsx`, `lib/research-engine/market-workspace.ts`, `app/market-workspace.css`, `tests/unit/market-workspace.test.ts`, scoped design record and this report.

Updated: Research workspace, frame, engine overview and command menu; navigation definitions, workspace search and legacy intelligence navigation; root stylesheet imports; project state, changelog and decision records.

## Verification

50 focused offline tests passed across Market evidence boundaries, navigation, Research presentation and intelligence. Scoped lint passed. Twelve browser scenarios passed against the development app at 1440px and 390px: legacy links, scope switching, independent search/filter state, Browser Back, row selection, source and candidate inspection, filter reset, keyboard tabs, research gates, settings/commands, mobile navigation and missing-run recovery. No runtime errors or business API writes were observed.

The final production build (including full TypeScript) passed. Fifteen browser scenarios then passed against that build at 1440, 768, 390 and 320px, including reduced motion, with zero runtime errors and zero business API writes. Thirty foreground/background text-token combinations meet 4.5:1 contrast, with a minimum of 4.71:1; small metadata was darkened after checking selected rows. Final captures and scenario results are recorded in `reports/operator-ui/market-customers/verification.json`. Documentation validation passed for all 40 required files.

Local preview: `http://127.0.0.1:4320/preview/research?tab=customers&area=research&cycle=sample-cycle`. Use the Market / Customers tabs to inspect both scopes.

## Screenshots

Before: previous Market screen (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-customers/before-market.png`).

After: Customers (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-customers/customers-desktop.png`), Market empty state (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-customers/market-desktop.png`), phone layout (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-customers/customers-phone.png`), bounded-run preview (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-customers/research-preflight.png`).

The before screen used the dark mission plus a plain findings panel and separate sidebar entries. The new screen uses one light Market workspace, two contextual tabs, a seamless findings area and connected detail panel.

## Remaining limits

This is local work, without deployment or hosted business-data changes. The sample does not demonstrate real research, live saving, customer demand or market movement. The current contract has no calibrated finding confidence, explicit impact/direction fields or longitudinal market series, so those visualizations remain absent. The other app sections retain their current visual theme.
