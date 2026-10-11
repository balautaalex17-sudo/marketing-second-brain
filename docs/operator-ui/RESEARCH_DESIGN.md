# Research decision workspace

2026-10-04. Implements the supplied Marketing Research Brain prompt inside the existing application. The user's subsequent complete-redesign, black shadcn and rounded-corner instructions govern the visual result, superseding the original light and 4–8px defaults.

The Research route now has its own full-height frame: a 240px shadcn Sidebar, 56px header, inset main canvas, rounded mission panel, four compact decision summaries, dominant opportunity table and a secondary attention column. Navigation, workspace search, account controls, business identity and the existing research/experiment logic are composed into this frame. Other workspace areas retain their existing appearance.

## Reference and component foundation

[Efferd Dashboard 2](https://efferd.com/view/dashboard-2) and [App Shell 2](https://efferd.com/blocks/app-shell#app-shell-2) provide the free hierarchy and layout foundation. The actual registry source was inspected with the documented CLI workflow. Public Dashboard 6, 7 and [10](https://efferd.com/view/dashboard-10) previews informed operational, rounded inset and neutral dark patterns; no Pro source was obtained. The configured registry remains `https://efferd.com/r/{style}/{name}.json`.

The actual shadcn registry supplies Sidebar, SidebarProvider, SidebarInset, Card, Table, Button, Input, Tabs, Dialog, Sheet, Tooltip and Separator. Existing equivalents retain the project's Radix foundation. Research-specific layouts, evidence rows, comparisons and proposal controls compose these primitives. Sidebar mobile portals inherit Research tokens and explicitly restore focus to the opening control. Local Manrope is retained with Lucide icons.

## Tokens and responsive geometry

Use the official [shadcn neutral dark theme](https://ui.shadcn.com/docs/theming), scoped to Research and its portals:

| Role | Value |
| --- | --- |
| Canvas | `oklch(0.145 0 0)` |
| Card, sidebar, popover | `oklch(0.205 0 0)` |
| Muted/accent surface | `oklch(0.269 0 0)` |
| Foreground | `oklch(0.985 0 0)` |
| Muted text | `oklch(0.708 0 0)` |
| Primary / primary text | `oklch(0.922 0 0)` / `oklch(0.205 0 0)` |
| Divider / input border | white at 10% / 15% |
| Focus ring | `oklch(0.556 0 0)` |
| Panel / control radius | 16px / 8px |
| Spacing | 4, 8, 12, 16, 24, 32px |
| Type | 26px title, 18px mission, 14px interface, 12px metadata |

Desktop canvas padding is 24px; phone padding is 16px. Panels are separated by 16px and carry one border without shadow. The sidebar collapses to icons and becomes a drawer below 768px. Its sections grow and its grid uses zero minimum tracks so enlarged labels wrap inside the rail. Attention panels move below the table at intermediate widths and stack on phones. The Research canvas explicitly scrolls at every width; tables retain a readable local horizontal scroller. Inspection docks at 1500px and above, otherwise opens a Sheet. Controls and navigation targets expand to at least 44px on phones. Motion respects reduced-motion preferences.

Tailwind v4 utilities use the `sb` prefix without Preflight. This keeps the added component styles from resetting unrelated legacy surfaces. Colors are scoped variables rather than global dark-mode changes. Tabs use explicit Radix orientation and active-state selectors; their list sits above full-width content. Dialog and Sheet close slots receive the same rounded control treatment as Buttons.

## Connected research workflow

Briefing, Market, Customers, Competitors and Opportunities share a mission, evidence packet, investigations and frozen candidate versions. The summary never invents profit estimates or percentages. Evidence preserves source dates, retrieval dates, version and limitations. Source claims, observations and interpretations remain distinct; model rank stability does not imply market validation.

Filters, sort, comparison selections, inspection, detail tabs and candidate versions remain URL-addressable. Full analysis has Thesis, Evidence, Opposition, Economics, Investigations and Runs, with browser Back and a return link that restores filters and table position. Challenge and Investigate further create bounded follow-up missions using current evidence and existing budgets. The proposal action creates the existing unapproved experiment draft, preserving approval and version boundaries. Preview calls never reach providers.

Run details expose actual tasks, structured outputs, call receipts, costs, errors and concise rationales. Existing durable checkpoints, cancellation, reservations, bounded retry and tenant/source permissions remain in place. Missing, restricted, stale, failed, partial, loading and filtered-empty states are explicit.

## Verification boundary

On 2026-10-04, production build/full TypeScript, scoped ESLint, 76 focused offline unit/API tests and 78 isolated browser checks passed. Browser checks cover the five views, comparison, filters/sort/reload, six full-width detail tabs, exact-version errors, browser Back/table position, settings, draft handoff, focus return, 320–1600px layouts, 200% text and actual phone-width scrolling. Reduced motion was enabled during capture. This is targeted verification, not a general accessibility certification.

Captures and browser results are under `reports/operator-ui/research-decision`. They use an isolated browser and explicitly illustrative fixtures, with external and business API requests blocked. Reference captures are under `.impeccable/review/references`; they document structure, not a pixel-identical reproduction. The black theme and softer cards deliberately follow the user's later corrections.

Run the local production preview on port 4311, then `node reports/operator-ui/research-decision/browser-check.cjs` to reproduce the browser checks in a fresh disposable context. The script visits only local preview routes and blocks all external and business API requests. `verification.json` and `build.log` preserve the results. The independent review and verdict are in `.impeccable/review/research-finish-review.md`; all four material fixes are resolved, with final disposition ship for the scored local repairs. The named role was unavailable, so a fresh general agent loaded the Impeccable reviewer instructions. The documenter used the same role fallback. DESIGN.md and `.impeccable/design.json` carry the scoped normative design authority. No artwork or shipping raster is introduced; PNGs are browser/reference evidence.

Local fixtures establish interaction behavior and deterministic budget/evidence/approval rules. They do not establish superior model quality or business outcomes. Strong single-agent and simpler ensemble comparisons require approved real models, a fixed evidence packet and comparable authorized budgets. Hosted persistence, production worker delivery and deployment remain unverified and were not performed.
