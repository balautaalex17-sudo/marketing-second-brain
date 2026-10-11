# Dashboard 5 combined with Research

2026-10-04. Local implementation of the user's request to combine the installed `@efferd/dashboard-5` style with the existing Research intelligence interface. [Open the local preview](http://127.0.0.1:4313/preview/research?tab=research).

## Composition and interactions

The mission, scope, orchestration, selected decision/test and seamless intelligence summary remain the primary context. Dashboard 5's wide analytical panel and compact source panel now form the next row: the categorical opportunity map sits beside an evidence profile. The ranked table, evaluator preferences and related unknowns follow as a shared surface. Rounded 16px graphite containers, aligned side tracks, compact Manrope and normalized neutral source bars combine the requested MacBook-style app geometry with the existing institutional tone.

Selecting a map point or opportunity row updates the decision, expanded row, related gaps, selected map caption and evidence profile through the existing URL state. The profile counts exact preserved citations, including opposition. Source-type bars and retrieval-age bins open the existing evidence inspector with matching filters and the same candidate scope. Closing it restores the originating control. Browser Back restores selection. Zero-count sources remain visible and disabled; missing evidence produces an explicit gap instead of an empty chart. Without a selected opportunity, the profile uses the complete saved mission source snapshot.

No research service, ranking algorithm, permission, budget, provider routing, business navigation or experiment-approval path changed. Source-type counts are not quality scores. Retrieval age, policy refresh and explicit expiry remain separate. The sample stays visibly illustrative.

## Sources and licensing

Inspected the rendered [official Dashboard 5 preview](https://efferd.com/view/dashboard-5) and [Dashboard catalogue](https://efferd.com/blocks/dashboard#dashboard-5), alongside the installed source. Reused the actual `ShareBarList` components from the [free registry block](https://efferd.com/r/radix-nova/dashboard-5.json), adapting their tokens, row density, border defaults and keyboard focus to Research. Efferd's [terms](https://efferd.com/terms) allow its free blocks for personal and commercial/client product use under their conditions; this is not an MIT license claim.

The opportunity map and retrieval histogram use original lightweight HTML/CSS. Recharts and next-themes were installed in the preceding block-installation task; this combination adds no dependency and does not load their runtime. The analytics demonstration arrays and demonstration shell/navigation remain unmounted. Existing shadcn/Radix and Lucide keep their upstream licenses. The original [36-candidate research and 18-pattern shortlist](RESEARCH_INTELLIGENCE_DESIGN.md) remains available.

## Source changes

| File                                                   | Change                                                                                                 |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| `components/operator/research/evidence-signals.tsx`    | New selected-source profile using Efferd source bars and an accessible retrieval histogram             |
| `components/operator/research/briefing.tsx`            | Wide-map / compact-profile composition above the existing table and unknowns                           |
| `components/operator/research/intelligence-panels.tsx` | Selected map caption reflects the same opportunity and citation count                                  |
| `components/operator/research/evidence-drawer.tsx`     | Initial source-type and age filters from the profile, preserving existing controls                     |
| `components/operator/research/engine-overview.tsx`     | Resolve scoped source inspection back to its selected opportunity                                      |
| `lib/research-engine/intelligence-view.ts`             | Typed source-view encoding and validation; malformed/unavailable scopes do not broaden to all records  |
| `app/research-intelligence.css`                        | Rounded asymmetric panel grid, normalized bars, inset keyboard focus and structural responsive layouts |
| `components/ui/chart.tsx`                              | Quote generated hexadecimal attribute values to prevent five CSS optimization warnings                 |
| `tests/unit/research-intelligence.test.ts`             | Scope boundaries, unavailable filters, evidence empty state and unselected mission snapshot            |

Also updated the scoped surface contract, DESIGN.md/sidecar, installation and original implementation notes, documentation index, project state/changelog and experience lessons. No package or lockfile change belongs to this combination.

## Responsive, accessibility and performance

Desktop keeps the wide analytical panel beside a compact 296px source profile, increasing to 330px at 1600px. Below 1200px these panels stack and the profile puts source mix beside retrieval age; unknowns use two full-width columns. Phones stack the profile sections, replace the map with linked ranked rows, and expand opportunity cells across their proper grid tracks. Desktop column-width specificity no longer squeezes those mobile cells.

Native buttons preserve labels, counts, disabled states, Enter activation and source-specific focus return. Source bars use inset focus outlines so the upstream clipping wrapper cannot hide keyboard focus. Histogram labels and counts carry meaning independently of color. Existing reduced-motion rules apply. The graphs use finite derived records, no animation loop, no new polling and no heavy chart import; the existing inspector and command palette remain lazy-loaded.

## Verification and screenshots

Final verification and disclosed inline visual review are recorded in `reports/operator-ui/research-efferd-5`. The previous redesign's screenshots remain unchanged. See the paired original, previous-current and final captures below. Local checks do not establish hosted persistence, source credibility, live model quality or commercial outcomes.

- Production build passed, including full TypeScript and 34 generated static pages; the five imported selector warnings were eliminated.
- All 75 focused Research/navigation unit tests passed. New coverage verifies scoped citations, malformed and unavailable source views, an honest evidence empty state and the unselected mission snapshot.
- Scoped ESLint passed without warnings for the eight affected TypeScript files; scoped formatting and documentation checks passed.
- All 70 production-browser checks passed: 27 for the combined panel, chart drill-downs, focus, selection/history, reduced motion, source borders and responsive widths, plus the 43 existing Research interaction checks. Both runs record zero runtime/console errors and zero business API requests.
- Fifteen live text-token contrast pairs passed normal-text contrast, with a minimum ratio of 5.31:1. The final layout detector returned an empty finding list. This is not a complete accessibility certification.
- Inspected production screenshots at 1440/1600/1280/1024/768/390/320px, then opened the actual combined Research preview in the in-app browser. Inline finish review (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-efferd-5/finish-review.md`), combined checks (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-efferd-5/combined-checks.json`), existing paths (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-efferd-5/regression/browser-checks.json`).

- Previous Research desktop (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-efferd-5/before-current.png`)
- Original supplied screenshot (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-efferd-5/before-original.png`)
- Combined desktop entry (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-efferd-5/after-desktop.png`)
- Wide map and source profile (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-efferd-5/after-analytics.png`)
- Priority opportunities and unknowns (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-efferd-5/after-opportunities.png`)
- Source bar drill-down (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-efferd-5/after-source-filter.png`)
- 390px evidence profile (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-efferd-5/after-390-profile.png`)
- 320px evidence profile (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-efferd-5/after-320-profile.png`)

Before: the compact landscape followed the opportunity table and source composition required opening the inspector. After: the landscape leads the analytical region beside visible source composition and retrieval distribution; chart selection opens the exact scoped source view. The decision and evidence relationships remain intact.

## Remaining limits

Calibrated confidence, measured profit potential, quantified information value and source-quality scores remain unavailable where the data model does not record them. No time-series growth chart is drawn from a single snapshot. The existing two-hypothesis sample is a sparse landscape, not proof of market depth. Very large candidate sets and independent usability/auditory screen-reader testing are not validated by these local captures. This change is local and has not been deployed.
