# Overview, Market and Customers integration

2026-10-11. The user's request is to keep Market and Customers inside Overview instead of switching to another dashboard. The preview now retains Overview's sidebar, rounded page, workspace search and local investigation store while changing the main content.

## Routes and behavior

| View | Canonical address |
| --- | --- |
| Overview | `/preview/overview` |
| Market | `/preview/overview?tab=market` |
| Customers | `/preview/overview?tab=customers` |

Sidebar and workspace-search links preserve the selected investigation, investigation view and existing research query parameters. Ordinary clicks use native history inside the same page; modifier clicks retain normal browser-link behavior. Browser Back/Forward and refresh restore the chosen section. Selecting a destination closes the mobile navigation drawer.

Existing `/preview/research?tab=market` and `?tab=customers` links forward to Overview while preserving their parameters, including repeated values. The existing HTML aliases also reach the integrated views. Explicit legacy addresses, Competitors and authenticated research routes keep their existing implementations.

## Implementation

| Source | Responsibility |
| --- | --- |
| [Overview app](../../components/operator/research/studio/app.tsx) | Persistent frame, active navigation, section switching and shared search |
| [Embedded research](../../components/operator/research/studio/overview-research.tsx) | Reuse the existing preview research and engine content with stable fixture inputs |
| [Integration styles](../../components/operator/research/studio/overview-research.css) | Full-width Market, scrolling Customers and content-sized Market header |
| [Studio styles](../../components/operator/research/studio/studio.css) | Exclude embedded research from Studio heading and button resets |
| [Research workspace](../../components/operator/research/workspace.tsx) | Optional embedded presentation without a second dashboard frame |
| [Research engine](../../components/operator/research/engine-overview.tsx) | Keep one Ctrl K owner and pass the Customers heading in embedded mode |
| [Customer content](../../components/operator/research/market-workspace.tsx) | Optional heading while retaining the existing scope, findings and actions |
| [Navigation helpers](../../lib/research-studio/navigation.ts) | Preserve investigation and filter context in canonical section links |
| [Previous preview route](../../app/preview/research/page.tsx) | Forward existing Market and Customers links |

The underlying Studio schema/store, research projections, ReferenceMarketWorkspace and URL-state helper are retained. Embedding uses an optional property that defaults to the existing full dashboard presentation. Studio's resets exclude the embedded subtree with unchanged selector specificity; other Studio controls retain their previous reset rules.

## Verification

- Production build, full TypeScript and scoped ESLint pass.
- Five existing offline unit suites pass: 44 tests covering Studio persistence, Overview initialization, exact research links, Market projections and navigation.
- Functional browser verification (local evidence omitted from Cloud snapshot: `../../reports/overview-integration/verification.json`) passes 96 checks: retained frame identity, local edits, Sources view, sidebar preferences, finding search/selection, evidence inspection, governed preflight, shared Ctrl K search, keyboard navigation, old links, repeated parameters and phone switching. No runtime/console errors, failed resource requests or external/connected-business requests were recorded.
- Desktop/tablet/phone captures cover 1440, 1280, 768, 390 and 320px. Initial visual review exposed inherited button/heading resets and a shrinking Market child. The tablet confirmation then exposed a wrapped description outgrowing its fixed header; the embedded header now follows its content.
- Final layout confirmation (local evidence omitted from Cloud snapshot: `../../reports/overview-integration/layout-verification-final.json`) passes 44 checks across all five widths, including the wrapped header, full-width content, shared frame and selected Customers scope. No runtime/console errors or external/connected-business requests were recorded. Final tablet, desktop and phone captures were visually checked.
- Repository `docs:check` still fails on existing absolute links with spaces in `reports/research-studio/inbox-history-2026-10-11/FINISH-REVIEW.md` and `reports/studio-navigation/HANDOFF.md`. The checker treats each path as ending at `Second`; none of the new integration links are reported. Those unrelated documents and the checker were retained.

The mechanical design check reports inherited palette/type advisories and the existing sidebar width transition; this change adds no new palette or animation. Local checks do not establish external design approval.

## Data boundary

This change shares the interface. Studio plans retain `second-brain-next-research-v1`; Market/Customer preview records retain their existing data model and `operator-strategy-preview-v1` storage. Sample findings remain explicitly illustrative. This does not connect Studio plans to live research execution or merge sample findings into saved investigations. No backend change, provider call, connected-business mutation or deployment is part of this task.

Open the local preview at `http://127.0.0.1:4366/preview/overview` and switch between Overview, Market and Customers.
