# Research intelligence interface implementation

Date: 2026-10-04. Scope: local Research briefing redesign and its connected inspection, command and configuration interactions. Preview: [Research briefing](http://127.0.0.1:4313/preview/research?tab=research).

The later request to combine the installed Dashboard 5 style with this interface is implemented in [the current combination report](RESEARCH_EFFERD_5_COMBINATION.md). Its map now precedes the ranked table beside a selected evidence profile. The original verification and captures below remain preserved as the earlier redesign baseline.

## Result

Research now presents a connected decision process: mission → recorded research stages → selected opportunity and proposed test → evidence and assumptions → unresolved gaps → ranked alternatives and evaluator preferences → coverage, changes and saved activity. It retains the existing five-view navigation, business semantics, routes, evidence versions, governed services and unapproved experiment handoff.

The user's rounded MacBook-style direction appears in the 16px analytical surfaces, soft controls, floating desktop evidence inspector and matching command palette. Graphite layers, fine dividers and compact Manrope typography preserve the serious enterprise tone. The mission and intelligence summary are flat, while the table, opportunity landscape and evaluations share one analytical surface beside critical unknowns.

[Reference research and selection](RESEARCH_INTELLIGENCE_DESIGN.md) records the screenshot audit, Designeer discovery, concrete enterprise references, component licenses, 36 candidates and 18 shortlisted patterns. No paid source or generated artwork was imported.

## Meaningful enhancements delivered

1. **Inspectable orchestration:** six research phases reveal real task states, source counts and saved receipts without fabricated agent activity.
2. **Decision and test surface:** selecting an opportunity changes its rationale, customer, next test, cost and measurement requirement together.
3. **Evidence verification language:** segmented category marks have an inspectable explanation; they do not imply numeric source confidence.
4. **Source freshness analysis:** five retrieval-age buckets, latest/oldest retrieval, missing review dates, explicit expiry and policy refresh.
5. **Opportunity landscape:** recorded evaluation rank versus verification category, synchronized with the table; equivalent ranked list on phones.
6. **Expandable opportunity rows:** customer problem, causal profit mechanism, assumptions, evidence and proposed test appear on demand.
7. **Critical unknown triage:** shows the explicitly affected opportunity, next investigation and recorded test time/cost; missing information value stays unknown.
8. **Contextual evidence inspector:** preserved excerpts, claims, source type, retrieval/publication metadata, versions, limitations, safe source links and citation copy.
9. **Relationship trace:** evidence, assumptions, opportunity, unresolved gap and test remain connected through exact saved references.
10. **Evaluator agreement:** current-packet, family-balanced preference share with the calculation and illustrative-data status available for inspection.
11. **Rank disagreement:** individual ballot ranks, rank range, rationale and objections stay visible rather than being hidden behind one score.
12. **Research coverage:** actual assignments, findings and cited-source counts across eight domains, with missing coverage explicit.
13. **Cycle diff:** source additions/revisions, unknown-text changes and rank movement only between compatible business/tenant snapshots.
14. **Keyboard command palette:** grouped research actions, opportunities, sources and unknowns; arrows, Enter, Escape and contextual empty results.
15. **Run preflight:** existing scope, sources, model configuration, budget and stopping bounds are reviewable before the existing run action.
16. **Advanced research settings:** progressive disclosure of existing call, concurrency, refinement and deadline limits, preserving role restrictions.
17. **Partial failure and processing inspection:** saved findings coexist with actual errors; queued and active phases remain distinct.
18. **First-run and empty states:** named missing mission/evidence/evaluation states guide the next action without fictitious metrics.

Saved activity, source previews, grouped evidence search, filters, comparison and conditional rank-history sparklines are additional integrated behaviors. A rank-history sparkline requires at least two compatible saved missions; the single sample cycle does not display invented history. Standard controls and cards are not counted toward the enhancement quota.

## Files

New implementation files:

| File | Responsibility |
| --- | --- |
| [app/research-intelligence.css](../../app/research-intelligence.css) | Scoped tokens, unified analytical composition, chart marks, inspector, commands, responsive and reduced-motion rules |
| [components/operator/research/intelligence-panels.tsx](../../components/operator/research/intelligence-panels.tsx) | Decision, trace, orchestration, summaries, map, unknowns, evaluations, coverage, diff, activity and preflight |
| [components/operator/research/evidence-drawer.tsx](../../components/operator/research/evidence-drawer.tsx) | Contextual source/candidate/unknown inspection, recency filtering, search and citation copy |
| [components/operator/research/command-menu.tsx](../../components/operator/research/command-menu.tsx) | Accessible grouped commands and saved-record search |
| [lib/research-engine/intelligence-view.ts](../../lib/research-engine/intelligence-view.ts) | Pure derived evidence, freshness, comparison, coverage, safe-link and ballot helpers |
| [tests/unit/research-intelligence.test.ts](../../tests/unit/research-intelligence.test.ts) | Data-boundary and derived-state regression coverage |
| [Research design research](RESEARCH_INTELLIGENCE_DESIGN.md) | Reference provenance, free licenses, candidate evaluation and interaction contract |
| [This implementation report](RESEARCH_INTELLIGENCE_IMPLEMENTATION.md) | Changed-file inventory, validation, final captures and remaining boundaries |
| [.impeccable/surfaces/research-intelligence.md](../../.impeccable/surfaces/research-intelligence.md) | Current scoped, user-directed design brief |

Existing files changed:

| File | Change within this task |
| --- | --- |
| [briefing.tsx](../../components/operator/research/briefing.tsx) | Connected page composition, ranked selection and row expansion |
| [engine-overview.tsx](../../components/operator/research/engine-overview.tsx) | Shared inspection state, lazy modules, preflight, keyboard entry and reliable focus restoration |
| [configuration.tsx](../../components/operator/research/configuration.tsx) | Disclosure of existing bounded policy fields |
| [loading.tsx](../../components/operator/research/loading.tsx) | Contextual mission/evidence/decision loading state |
| [presentation.ts](../../lib/research-engine/presentation.ts) | Safe internal return parameters retain selection and expansion |
| [workspace-shell.tsx](../../components/operator/workspace-shell.tsx) | Research-specific header search and keyboard dispatch |
| [app/layout.tsx](../../app/layout.tsx) | Import the scoped Research stylesheet |
| [package.json](../../package.json), [package-lock.json](../../package-lock.json) | Add cmdk 1.1.1 only for this redesign |
| [DESIGN.md](../../DESIGN.md), [.impeccable/design.json](../../.impeccable/design.json) | Merge the scoped Research tokens, typography, composition and motion contract |
| [STATE.md](../../STATE.md), [CHANGELOG.md](../../CHANGELOG.md), [docs/INDEX.md](../INDEX.md) | Record local implementation and verification scope |
| [DECISIONS.md](../../experience/DECISIONS.md), [LESSONS.md](../../experience/LESSONS.md), [FAILURES.md](../../experience/FAILURES.md) | Record data-truth choices and observed verification/focus defects |

This checkout already contained substantial unrelated changes and untracked Research infrastructure. The table describes this task's edits, not every change in the working tree. No existing work was reverted or committed. Temporary execution-state fixtures were removed; their URL returns 404 in the final production build.

## Components and licensing

The only newly installed dependency is **cmdk 1.1.1**, loaded when commands open, under the [MIT license](https://github.com/dip/cmdk/blob/main/LICENSE.md).

The redesign reuses existing local [shadcn/ui primitives, MIT](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md), [Radix Primitives, MIT](https://github.com/radix-ui/primitives/blob/main/LICENSE), and installed [Lucide icons, ISC](https://github.com/lucide-icons/lucide/blob/main/LICENSE). Existing Efferd free dashboard/app-shell hierarchy remains the foundation; no additional paid block source was used. Opportunity, recency, agreement and relationship marks are original HTML/CSS/SVG over existing records.

Tremor, TanStack, Motion Primitives, Kibo, coss/Origin and other free-library candidates informed selection but were not installed or copied. Their verified licenses and rejection/adoption decisions are in the [research record](RESEARCH_INTELLIGENCE_DESIGN.md). Designeer is a catalogue source; Linear, Palantir, Grafana, Bloomberg and Raycast are interaction references, not copied components.

## Data and state connections

The existing URL state now carries `focus`, `expanded`, `inspect` and `inspectKind`. Selecting a map point or opportunity row changes the decision surface, evidence trace, selected table row, related unknowns and evaluator panel together. Source and unknown inspection follow explicit candidate links. Browser history and safe analysis-return links restore context and scroll position.

Derived helpers use the current source packet, exact candidate/source versions and existing saved ballots. Comparison requires matching tenant, business, horizon and opportunity pool. A removed unknown is reported as a text change, not automatically marked resolved. Assumptions are shown in their saved opportunity context; the UI does not invent individual source-to-assumption edges.

Existing provider routing, run start/cancel/polling, role authorization, budgets, source permissions and experiment proposal services continue to govern execution. Settings and commands respect `canConfigure`. Sample research remains explicitly illustrative and cannot run a live model. No provider, database or deployment action was performed for verification.

## Performance, responsive behavior and accessibility

Evidence and command modules load on demand. Small analytical marks avoid an additional chart/graph runtime, continuous simulation and animated counters. The evidence list initially renders 25 records, with progressive disclosure. Command filtering searches the complete saved record set before bounding displayed results. The incumbent abortable five-second active-run poll remains; elapsed time updates every ten seconds only during active research. No formal performance benchmark was run.

The desktop unknowns track moves below opportunities under 1200px. The decision/test layout stacks below 900px. At 600px and below, a native scope/limits disclosure preserves mission context while bringing the decision higher on screen; rows become structured expandable records and the landscape becomes a ranked list. The inspector floats within the desktop frame and fills the phone width. Existing navigation collapses to its labelled drawer.

Semantic tables, buttons and native disclosures, labelled modal dialogs, visible focus outlines, keyboard commands, source-link labels and non-color-only state text remain available. Nested inspection restores the original opener after Escape. Research transitions use 160ms state feedback and are disabled for reduced motion. Fifteen primary/secondary/tertiary text-token/background pairs passed normal-text contrast checks, with the lowest checked ratio 5.31:1. This is a scoped contrast check, not a complete accessibility certification.

## Verification

- **Production build and full TypeScript:** passed with the disposable fixture excluded from the shipped route set.
- **Focused unit tests:** 71 passed across research-intelligence, research-presentation, research-workspace, research-engine and workspace-navigation.
- **Scoped ESLint and formatting:** passed for the changed implementation files.
- **Documentation validation:** passed for the project's 40 required files; the scoped design and implementation records are linked from the documentation index.
- **Browser checks:** 101 passed: 43 production-build interactions, 30 disposable execution/state checks, 20 detail/keyboard/enlarged-text checks and eight repeated focus-restoration checks.
- **State coverage:** no research, missing evidence, queued, active, synthesis, partial failure, unavailable/stale sources, disagreement, compatible cycle changes, loading and failed configuration/start responses.
- **Responsive coverage:** 1600, 1440, 1280, 768, 390 and 320px, including child/table overflow, phone scope, navigation, full-width inspection and reduced motion.
- **Runtime boundary:** production and final captures recorded no runtime errors and no research mutations. Two expected 503 responses in the disposable-state suite were locally intercepted mock POSTs; no real service request was sent.
- **Visual review:** final desktop, analysis, inspector, command and phone captures were inspected and the layout was polished. Review was inline because no independent reviewer was used; review record (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/finish-review.md`).

Raw evidence: production interactions (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/browser-checks.json`), disposable states (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/state-checks.json`), detail checks (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/detail-checks.json`), focus checks (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/focus-checks.json`), final capture/contrast checks (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/final-captures.json`).

The final token detector ran once and returned six advisory findings. Its three 3px radii were normalized to 4px, its literal neutral color was replaced by the neutral token, and its two 16px heading uses were documented as the inspector-title role. Those resolutions were checked directly; the raw detector report (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/design-detector.json`) was retained rather than rewritten as a zero-finding result.

## Before and after

| Baseline | Implemented interface |
| --- | --- |
| Equal-weight mission and metric cards | Flat mission, dominant decision/test pair, divided summary and one analytical region |
| Passive research button/status | Inspectable recorded stages and governed run preflight |
| Evidence represented mostly by counts/text | Segmented verification, retrieval distribution, preserved excerpts and contextual source relationships |
| Static opportunity list | Expandable ranked rows synchronized with landscape, unknowns and evaluations |
| Unknowns as a normal list | Explicit affected decisions, proposed investigation and honest missing cost/information values |
| Model process invisible | Current-packet family preferences, individual rankings, objections and dispersion |
| Independent-looking widgets | Shared selection and safe return context across decision, table, chart and inspector |
| Phone as a narrowed desktop | Collapsed scope, structured rows, ranked map alternative and full-width inspection |

Baseline screenshot:

!Research briefing before redesign (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/before.png`)

Final briefing:

!Research briefing after redesign (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/after-desktop.png`)

Final analytical region:

!Ranked opportunities, landscape, unknowns and evaluations (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/after-analysis.png`)

Final evidence inspector:

!Floating evidence inspector with source recency and filtering (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/after-evidence-library.png`)

Additional captures: source detail (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/after-source.png`), command palette (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/after-command.png`), run preflight (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/after-preflight.png`), coverage and changes (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/after-coverage.png`), tablet (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/after-768.png`), 390px phone (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/after-390.png`), 320px phone (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/after-320.png`), phone inspector (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/research-intelligence/after-mobile-drawer.png`).

## Remaining weaknesses and boundaries

Current records still lack calibrated source confidence, measured profit inputs, quantified information gain, assumption-level source edges and explicit urgency/impact scores. The interface communicates these gaps; a numeric profit-confidence or information-value chart would require real data. The sample has one mission and illustrative ballots, so live throughput, multi-cycle improvement and real model quality cannot be inferred from it.

This work has not been deployed. Hosted persistence, provider activation, real evidence quality, measured business outcomes and representative-user usability remain separate verification tasks. The local interface, data derivations and inspected interactions passed the checks above.

## Design-system record

Authority: current user direction and the scoped Research brief, preserving the existing product architecture.
Typography: existing locally hosted Manrope, compact heading/body/metadata roles and aligned numbers.
Material: graphite layers, fine border hierarchy, restrained semantic marks and 16px rounded analytical surfaces.
Interaction: shared decision selection, contextual modal inspection, progressive disclosure and keyboard search.
Scope: Research and its portals only; unrelated design scopes were preserved. The design contract records observed local behavior, not live business results.
