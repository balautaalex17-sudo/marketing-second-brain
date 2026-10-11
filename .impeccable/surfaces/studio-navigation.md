---
version: 1
slug: studio-navigation
primary_target: components/operator/research/studio/app.tsx
related_targets:
  - components/operator/research/studio/workspace-heading.css
---

# Investigation navigation

Mode: Operate. Precisely specified local extension of the incumbent Market/Research visual system. The user rejected the full-width Research/Brief/Plan/Sources toolbar in `reports/studio-navigation/requested-toolbar.png` and requested another implementation consistent with the other tabs.

THESIS: The investigation title leads the page; navigation and actions belong to its content rather than a second application bar.

OWN-WORLD: Preserve MarketInter, white surfaces, charcoal emphasis, existing muted text and a light inset navigation rule. No new visual identity or dependencies.

STORY: Name the investigation, switch between Brief, Research Plan and Sources, inspect real local save status, undo or redo, and open the existing launch review.

FIRST VIEWPORT: One editable investigation title and current-view description, contextual actions to the right, then an underlined navigation row above the existing workspace. The Brief editor and rounded Research Protocol remain intact.

FORM: Reuse the existing title, buttons, local-save disclosure, history and URL behavior. Wrap actions below the title on narrow screens and retain accessible controls. No separate full-width toolbar or duplicated Brief title.

FINISH: Compare desktop, tablet and phone captures with the supplied rejection and incumbent references. Verify navigation, URL/reload, rename, save, undo/redo, return and launch using disposable browser-local fixtures. Preserve global design-system files and unrelated surfaces. Fresh review and a scoped completion record finish this change.

## Completion, 2026-10-10

LOCAL FACT: the rejected full-width toolbar and duplicate Brief heading are removed. One editable investigation title, current-view description and contextual save/history/Launch actions now lead every view; transparent underlined tabs and All research follow the incumbent inset layout. Existing store, schema, dependencies, editor, rounded Protocol, Plan and Sources behavior are retained.

Final build, full TypeScript and scoped app lint pass. Disposable, externally network-blocked production-browser verification records 17 checks, 11 captures, five widths (1440/1307/768/390/320) and zero runtime/console errors, including rename/undo/redo/reload, view/ID preservation, keyboard navigation, honest saving, Launch/return and responsive geometry. No inherited Protocol test totals are counted here; full repository lint retains pre-existing failures.

Fresh internal review returns ship with no material fixes. Default agents substituted for the unavailable named Impeccable reviewer and documenter roles. The sole detector advisory concerns the accepted 25px phone title; its native single-line ending clips at 320px while remaining editable. Global DESIGN.md/design.json and eight adjacent source files are hash-preserved; final implementation hashes match and generated configuration is restored.

[Handoff, all final captures and exact evidence](../../reports/studio-navigation/HANDOFF.md). Saving remains browser-local; external design approval, accessibility certification, hosted persistence, provider/retrieval/research execution and deployment are not established. Next: refresh the built preview on 4341 and review Brief, Research Plan and Sources in an investigation.

## 2026-10-11: Integrate Market and Customers into Overview

Latest user authority keeps Market and Customers inside Overview's sidebar and rounded page. Their canonical addresses are `/preview/overview?tab=market` and `?tab=customers`; only the main content changes, with native history preserving investigation/view/filter context and old links forwarding. Reuse the existing research content, retain sample and browser-local boundaries, and exclude the embedded subtree from Studio heading/button resets. The Market content spans the available width and its header follows wrapped text. [Implementation and current evidence](../../docs/operator-ui/OVERVIEW_RESEARCH_INTEGRATION.md).
