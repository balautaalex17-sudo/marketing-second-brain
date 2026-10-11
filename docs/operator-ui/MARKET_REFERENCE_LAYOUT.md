# Market layout matching the supplied reference

2026-10-04. The user's latest image and instruction to copy its layout supersede the earlier Market/Customers composition. This is a local implementation, not a deployment.

## Composition

The rounded application frame has a 164px pale sidebar, macOS-style window dots, a small Research > Market breadcrumb, a compact Market heading and two-line introduction. The required Market / Customers switch sits beside the heading.

The four-part summary is above the left-hand findings area. A 312px research-history panel sits 24px higher in the right column, directly above the selected finding inspector. The table follows the reference's seven columns: Finding, Type, Direction, Impact, Evidence, Confidence, Updated. Compact finding filters, search and a settings/segment popover precede it.

The inspector follows the reference's sequence: signal and metadata, reported or observed change, evidence counts and inspection, interpretation, business implication, affected opportunities, critical uncertainty and proposed next investigation. Source excerpts are available through disclosure, and full source records use the existing evidence drawer. Actual recorded ranks appear on related opportunity links.

Mission setup, orchestration, investigation records, the planning cycle, sample reset and manual records remain accessible below the primary composition or in disclosures. They no longer push the table and inspector down the first viewport.

## Data and interactions

Market still scopes explicit market/distribution tasks; Customers scopes customer/offer tasks. URL state preserves independent scope filters, search, selection and closed-panel state. Legacy customer URLs, Browser Back and arrow-key tabs remain supported. Closing the finding inspector returns focus to a finding row. Settings and research preflight return focus to visible controls.

Counts use exact saved findings, available source records, related opportunities and task state. Referenced unavailable sources remain inspectable as missing. Related sources and proposals reuse the governed drawers. New investigation and refresh review open existing bounded research preflight; they do not bypass source permissions, model approval, budgets or sample execution gates.

Direction, impact and confidence have no assessed values in the current claim contract. Their columns stay explicitly unassessed. Updated is the latest source retrieval, labelled as such, not a fabricated publication timestamp. The compact history chart plots only actual saved research cycles, in time order, capped at six. Missing months are never inserted. One saved cycle explicitly says a trend is not established.

The illustrative sample contains one Customers claim and no Market findings. Its density differs from the reference's fourteen example rows. No example financial metrics, business claims or rising market series were added to production data.

## Files and dependencies

Updated for this correction:
- `components/operator/research/market-workspace.tsx`: shared reference composition, seven-column table, history, relational inspector and filter popover.
- `components/operator/research/layout.tsx`: narrow light rail, rounded frame, compact breadcrumb and actual footer search/account controls. Existing other Research layouts remain supported.
- `components/operator/research/engine-overview.tsx`: disclosed mission setup, existing preflight/settings wiring and focus restoration.
- `components/operator/research/workspace.tsx`: supporting cycle/reset controls follow the primary content in both document and visual order.
- `lib/research-engine/market-workspace.ts`: saved-cycle history adapter.
- `app/market-workspace.css`: scoped light tokens, reference geometry, responsive rows and reduced motion.
- `tests/unit/market-workspace.test.ts`: actual-cycle ordering, invalid-date omission, deduplication and history bounds.
- This report, the scoped design record, project state, changelog and decision log.

New correction artifacts: `reports/operator-ui/market-reference/verify.cjs`, verification reports and screenshots. No application dependency was installed.

Original layout and SVG/CSS geometry reuse the installed [shadcn/ui](https://github.com/shadcn-ui/ui) foundation (MIT). The newly used Popover comes from installed [Radix primitives](https://github.com/radix-ui/primitives) (MIT); Tabs, Dialog and Sheet were already present. Existing [Lucide](https://github.com/lucide-icons/lucide) icons use ISC. No paid component source or external reference asset is shipped.

## Performance, accessibility and responsiveness

The scope adapter and saved-cycle history are memoized. The small chart is inline SVG with an accessible description, without a chart runtime, timers or ambient animation. Existing heavy inspection and command views remain lazy-loaded. All evidence links preserve original record identifiers.

Semantic tables, labelled search/filters, keyboard tabs, visible focus, focus return, readable light tokens and reduced-motion support are retained. Document order follows the visual main layout, including the moved mission/cycle controls. Native disclosure separates detail from the primary view. Phones increase control/text sizes, render table findings as structured rows and use the existing navigation sheet. Intermediate widths stack the right context when two columns cease to be readable.

## Verification and captures

The final production build, including full TypeScript, passed. Fifty-two focused offline unit tests, scoped lint and documentation validation (40 required files) passed. Twenty-five browser scenarios passed against the final production build at 1280, 1100, 960, 768, 390 and 320px, with zero runtime errors, zero console errors and zero business API mutations. Eighteen rendered text/background pairs passed 4.5:1 contrast, with a minimum of 4.81:1. Final results, measured geometry and contrast are saved in `reports/operator-ui/market-reference/verification.json`, `reference-geometry.json` and `contrast.json`.

Reference dimensions are measured at 1280 x 853. The checks cover rail width, summary/table placement, right-column placement, column labels, scope/history behavior, inspector close/reopen, source and opportunity inspection, segment popover, search reset, preflight gates, settings, commands, keyboard and narrow layouts. No business API mutations or live research are intended in this verification.

- Previous combined screen (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-customers/customers-desktop.png`)
- Reference-matched Customers screen (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference/customers-desktop.png`)
- Market empty state (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference/market-desktop.png`)
- Phone layout (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference/customers-phone.png`)
- Research preflight (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/market-reference/research-preflight.png`)

Preview: [Market](http://127.0.0.1:4320/preview/research?tab=market&area=research&cycle=sample-cycle) / [Customers](http://127.0.0.1:4320/preview/research?tab=customers&area=research&cycle=sample-cycle).

## Remaining limits

This implements the reference's layout with actual application data. Sparse saved research, unassessed confidence/impact/direction and insufficient cycle history remain visible. Other app sections have their existing theme. Hosted saving, real model execution, observed market movement and business outcomes are separate from these local UI checks.

