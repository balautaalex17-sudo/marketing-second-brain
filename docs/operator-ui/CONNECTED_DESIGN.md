# Connected fingerprint and Blender cabinet

2026-09-17. The owner requested the final fingerprint and Blender design in the real Nexas Work workspace.

## Result

The authenticated Overview uses the original fingerprint mask with the selected cyan, blue, and lavender palette. Its legend comes from saved evidence: eight confirmed facts, three hypotheses, and ten open questions. Selecting a legend entry highlights its color and links to the corresponding Business filter. The colored geometry is explicitly decorative, not a percentage or an assessment of marketing performance. Unavailable counts remain unavailable; zero records renders a muted print.

Business uses the original Blender ceramic cabinet, now connected to private saved records instead of the demo catalog. Eight drawers navigate Customers, Products & offers, Market & positioning, Economics, Goals & boundaries, Operations, Brand & assets, and Customer journey. Nexas Work has 29 records: the 21 evidence records above and eight owner instructions. Counts and paper cards derive from those records. Incoming extraction candidates remain in the governed review area; they are not relabelled as saved facts or hypotheses.

The drawer links remain readable and keyboard accessible. Search covers title, statement, and required evidence; selecting a search result clears the query and focuses its full record. Record details retain limitations, rationale, next evidence, and source inspection. All reads use existing authenticated, business-scoped database access. There are no new tables, writes, policies, or browser-local business copies.

The cabinet loads on visibility, renders on demand, respects reduced motion, and has a poster fallback. Phones initially show the section directory with an Explore 3D control. The connected layout adapts when the source inspector narrows the page.

## Implementation

- `components/operator/goal-fingerprint.tsx`: source-driven counts and links; original fingerprint asset preserved.
- `components/operator/overview.tsx` and `components/operator/overview-charts.tsx`: connected Overview.
- `components/operator/business/business-record-cabinet.tsx`: saved record navigation, search, filters, details, and focus.
- `components/operator/business/business-brief.tsx`: cabinet plus existing governed review controls.
- `components/operator/business/business-cabinet.tsx` and `cabinet-scene.tsx`: explicit route/storage props and real record labels; supported shadow mode.
- `lib/operator/business-sections.ts`: reusable section metadata with no fictional catalog import.
- `lib/operator/business-service.ts`: scoped category, question context, and active instruction reads.
- `app/operator-finish.css`: connected desktop, inspector, and phone layouts.

Legacy demo callers pass their fixture values explicitly. Public legacy demo routes still redirect to the clean workspace and do not restore the fictional business.

## Verification

TypeScript, scoped ESLint, and the production build pass. Authenticated browser checks used the actual owner account through the application, without editing business records. Confirmed counts and filters, direct 3D Offers selection, a lifted paper card opening the writing record, original-source context, paywall search and record selection, 390px phone expansion/deferred model loading, and 320px layout fit. Reduced-motion drawer navigation passed. Deliberately blocking the GLB produced the poster while section links still navigated; the temporary browser overrides were restored and the local test tab closed. Desktop and phone screenshots were visually inspected in the browser.

The first browser pass exposed two interaction issues: record details could open below the visible cabinet, and search could obscure a selected result. Both are fixed. An existing flex alignment made the new record panel shrink to its content; the connected panel now fills its available width. A development-only hot-reload warning after changing effect dependencies cleared on full navigation; the production check must use a fresh document.

Publication and final hosted evidence are recorded in [beta deployment](BETA_DEPLOYMENT.md). No production alias, database migration, provider access, session execution, or paid activity is part of this design update. The first-session brief remains a draft pending the already-recorded runtime and inference-budget setup.

Next check: open Overview, select an evidence color, then use the Business drawers and inspect a source. The [original cabinet design](BUSINESS_CABINET.md) preserves asset construction and earlier fixture-only verification history.
