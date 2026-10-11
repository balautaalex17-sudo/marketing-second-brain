# Research intelligence control surface

Date: 2026-10-04. Scope: existing Research briefing, its inspection and command interactions, and saved research configuration. Local implementation; no release or live research authorization is implied.

## Baseline and constraints

The supplied 1440 × 960 screenshot and the running baseline preserve a useful five-view navigation, enterprise charcoal palette, mission, ranked opportunities, unknowns and evidence. The weakness was equal-weight rectangular surfaces and passive text. The implementation retains the Efferd/shadcn frame, routes, versioned research contracts, private tenant boundaries, durable worker polling, model permissions, budgets and unapproved experiment handoff.

The data audit found source/version/date/limitations, task states and receipts, exact evidence citations, verification categories, family-balanced ballots, ranks, economic scenarios, test designs and mission snapshots. Numeric source confidence, calibrated success probabilities, information-gain estimates, assumption-level citation edges and risk/urgency scores are **not** available. The design exposes these limits instead of making numbers for charts.

## Reference research

[Designeer](https://www.designeer.xyz/) was a priority source. Its home and Components catalogue were inspected visually and through its page-provided search tools for dashboard, table, command, motion, chart, workflow, component and interface. The catalogue surfaced Tremor, shadcn, Radix, Motion Primitives, Cult UI, coss, Kibo, NumberFlow, 21st.dev and other libraries. Designeer is a discovery catalogue, rather than a collection of individually addressable enterprise screen layouts. References below follow its relevant entries to inspect actual examples; no Designeer design was copied.

The strongest concrete references were:

- [Linear UI redesign](https://linear.app/now/how-we-redesigned-the-linear-ui): hierarchy, compact type, muted grouping, persistent context and multi-pane inspection. Its interface image was inspected in the browser.
- [Efferd free dashboard blocks](https://efferd.com/blocks/dashboard): existing inset frame and navigation foundation; public free dashboards were inspected. No paid source was downloaded or newly copied.
- [Tremor](https://www.tremor.so): actual analytical examples, small quantitative marks embedded beside rows, and mixed table/chart compositions. Homepage examples were inspected visually.
- [Palantir object tables](https://www.palantir.com/docs/foundry/workshop/widgets-object-table/) and [object views](https://www.palantir.com/docs/foundry/object-views/standard-object-views/): durable object selection, relationships, context and drill-down.
- [Grafana trace interface](https://grafana.com/docs/grafana/latest/visualizations/simplified-exploration/traces/ui-reference/): execution stages, actual activity, inspection and failure visibility.
- [Bloomberg internal research management](https://www.bloomberg.com/professional/insights/risk/leverage-bloomberg-internal-research-management/): auditable research alongside decision context; official product imagery and terminal density were researched.
- [Raycast lists](https://developers.raycast.com/api-reference/user-interface/list): grouped keyboard-first search and actions.
- [shadcn command](https://ui.shadcn.com/docs/components/radix/command): command input, grouped results and keyboard interaction; rendered examples inspected in the browser.

Godly, SaaSFrame, Lapa Ninja, Land-book, Dribbble, 21st.dev and free component catalogues were searched/opened. Mobbin exposed limited public content; Awwwards and Behance requests were not reliably accessible. These are discovery sources, not claims of private-screen inspection. The shipped design is based on the available concrete references above.

### Composition study by region

Each region was compared against at least two relevant examples/patterns from the inspected reference set before selecting its composition. Catalogue entries were followed to first-party documentation; a catalogue listing alone is not a visual reference.

| Region | References studied | Design decision |
| --- | --- | --- |
| Briefing header | Efferd free dashboard; Linear UI; Palantir object view | Flat mission header and compact scope metadata, leaving the decision surface as the dominant region |
| Orchestration | Grafana trace interface; compact workflow/node examples; Motion Primitives catalogue | Small six-stage strip with expandable saved task ledger, rather than a large agent graph |
| Intelligence summary | Tremor metric/microchart examples; Efferd dashboard; Linear muted grouping | One seamless summary strip with inspectable evidence, freshness and unknowns |
| Opportunity ranking | Palantir object table; Tremor analytical rows; TanStack expansion examples | Recorded rank × verification-category map synchronized with table and decision |
| Evidence | Bloomberg research management; Palantir object views; Tremor source/table composition | Preserved excerpt, versions, dates, limitations and exact citing opportunities |
| Unknowns | Palantir object context; Grafana failure/context inspection; Linear details pane | Traceable decision exposure and next test, with unmeasured impact/cost explicit |
| Opportunity table | Palantir object table; shadcn data table; TanStack row expansion | Dense ranked rows, progressive expansion, linked records and retained comparison |
| Evidence drawer | Linear multi-pane UI; Radix modal dialog; Palantir object views | Accessible contextual Sheet with filtered source library and relationship drill-down |
| Research settings | Existing governed form; Radix Dialog; shadcn form/command primitives | Bounded preflight plus progressive disclosure of existing model/stop controls |
| Execution state | Grafana traces; task/receipt ledger; Motion Primitives restrained disclosure | Saved queued/running/failed states, receipt-based activity, retained partial findings |
| Search / command | Raycast List; shadcn Command; cmdk examples | Grouped research actions and saved records with arrows, Enter and Escape |

## Free component evaluation

No paid component is needed. The new application dependency is **cmdk 1.1.1**. Existing shadcn/Radix primitives remain the interaction foundation. Analytical marks and relationship views are small original HTML/CSS/SVG implementations over the existing contracts.

Verified sources:

| Library | Source / license | Fit and adoption |
| --- | --- | --- |
| shadcn/ui | [MIT](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md), [data table](https://ui.shadcn.com/docs/components/data-table) | Reuse existing local Radix-based primitives; normalize all styles |
| Radix Primitives | [MIT](https://github.com/radix-ui/primitives/blob/main/LICENSE), [Dialog](https://www.radix-ui.com/primitives/docs/components/dialog) | Existing focus trapping, modal semantics, keyboard dismissal and portal foundation |
| cmdk | [MIT](https://github.com/dip/cmdk/blob/main/LICENSE.md), [package](https://www.npmjs.com/package/cmdk) | Adopted for keyboard selection/search; loaded on command opening |
| Tremor | [Apache 2.0 with listed MIT subcomponents](https://github.com/tremorlabs/tremor/blob/main/LICENSE) | Strong analytical reference; no code/package imported |
| TanStack Table | [MIT](https://github.com/TanStack/table/blob/main/LICENSE), [expansion](https://tanstack.com/table/latest/docs/guide/expanding) | Expansion/filter patterns studied; current small table does not need another engine |
| React Flow / XYFlow | [MIT repository](https://github.com/xyflow/xyflow), [examples](https://reactflow.dev/examples) | Candidate for real graph workflows; rejected for this compact briefing |
| Kibo UI | [MIT source](https://github.com/shadcnblocks/kibo/blob/main/license.md), [registry](https://www.kibo-ui.com/) | Complex shadcn-compatible patterns researched; no extra library adopted |
| Motion Primitives | [MIT](https://github.com/ibelick/motion-primitives/blob/main/LICENCE.md) | Disclosure/transitions researched; simple CSS suffices |
| coss / Origin UI | [mixed-license boundaries](https://github.com/cosscom/coss/blob/main/README.md) | `apps/ui` and `apps/origin` MIT; other code AGPLv3. Origin is a legacy snapshot with limited maintenance. No source imported |
| NumberFlow | [MIT package](https://www.npmjs.com/package/@number-flow/react) | Maintained counter candidate; not adopted because no quantitative animation is needed |
| Recharts | [MIT repository](https://github.com/recharts/recharts) | Viable for future economic charts; not installed for these small categorical marks |
| Motion | [MIT package](https://www.npmjs.com/package/motion) | Viable for richer motion; no new runtime needed for 160ms CSS interaction |

21st.dev, Aceternity, Magic UI, React Bits, HyperUI, Float UI and Cult UI were also searched. Individual registry licenses and component dependencies vary. Unverified items were not copied; decorative examples were rejected on decision value. Open source does not automatically imply every block in a catalogue has the same license.

Package metadata was checked for current versions, license fields, publish activity and unpacked size. Unpacked size is **not** a bundled download measurement. Large chart/graph runtimes lose to small semantic HTML/SVG for the available data. No library was selected on stars or appearance alone.

### Candidate matrix, 36 patterns

Scores are design-fit judgments out of five, not measured business outcomes. S denotes the 18 shortlisted patterns. Custom means original implementation, with references studied rather than code imported.

| # | Candidate / source | Purpose | Fit | Decision, accessibility and cost |
| --- | --- | --- | --- | --- |
| 1 | Mission header / Efferd, Linear | Scope and objective | 5 | Retain foundation; responsive text/actions, no added runtime |
| 2 | Split analytical workspace / Linear, Palantir | Persistent decision context | 5 | Use seamless table plus context track; stack below 1200px |
| 3 S | Orchestration strip / Grafana, custom | Explain stages | 5 | Ship; semantic phase buttons, saved outputs only |
| 4 | Branching workflow / React Flow MIT | Show parallel dependencies | 3 | Reject full runtime without useful graph data |
| 5 S | Task ledger / Grafana, custom | Audit execution | 5 | Ship; native disclosure and actual receipts/errors |
| 6 | Execution timeline / Aceternity candidate | Temporal ordering | 3 | Defer because task-start timestamps are absent |
| 7 S | Primary decision / Linear, custom | Next commercial choice/test | 5 | Ship; actual ranking, rationale and baseline |
| 8 S | Evidence composition / Tremor, custom | Interpret source coverage | 5 | Ship; citations, opposing records and dependence groups |
| 9 S | Freshness distribution / Tremor, custom | Inspect refresh needs | 5 | Ship; keyboard filters with exact counts, no numeric credibility |
| 10 | Recency timeline / Kibo MIT | Source age | 4 | Prefer compact buckets with latest/oldest metadata |
| 11 S | Opportunity map / Tremor, custom | Rank versus evidence | 5 | Ship; accessible buttons and equivalent phone list |
| 12 | Ranked spectrum / custom | Narrow-screen comparison | 4 | Use as responsive map alternative |
| 13 S | Expandable rows / TanStack, shadcn | Progressive decision logic | 5 | Ship using existing table, no new engine |
| 14 | Opportunity comparison / existing Radix | Compare alternatives | 5 | Preserve existing implementation and safe return state |
| 15 S | Unknown triage / Palantir, custom | Find unresolved exposure | 5 | Ship; affected decision, test, time/cost, unquantified values |
| 16 | Information-value matrix / custom | Best research investment | 2 | Reject fake information-gain and resolution-cost coordinates |
| 17 S | Evidence drawer / Radix MIT | Audit without navigation | 5 | Ship; accessible modal, lazy module and focus return |
| 18 | Source preview / Palantir, custom | Quick source reading | 4 | Integrate excerpts inside evidence drawer |
| 19 S | Relationship trace / Palantir, custom | Evidence → decision → test | 5 | Ship exact references; no invented assumption-level edges |
| 20 | Force graph / existing d3-force | Knowledge relationships | 2 | Reject graph decoration and continuous simulation |
| 21 S | Family consensus / custom | Independent preference | 5 | Ship recorded top-choice share with methodology and sample label |
| 22 S | Rank dispersion / custom | Expose disagreement | 5 | Ship rank range and individual ballot rationale |
| 23 | Evaluator comparison / custom | Explain contested variables | 5 | Integrate provider-family disclosure and objections |
| 24 | Rank history / original SVG | Priority changes | 4 | Ship only with ≥2 comparable mission records |
| 25 S | Coverage matrix / Tremor, custom | Known and missing domains | 5 | Ship assigned/finding/source counts, not completeness percentages |
| 26 S | Research diff / custom | Changes between snapshots | 5 | Ship tenant/business-scoped revisions and comparable ranks |
| 27 S | Command palette / cmdk MIT | Fast navigation/inspection | 5 | Ship keyboard primitives; lazy load within existing Dialog |
| 28 | Grouped research search / Raycast, cmdk | Search by record type | 5 | Integrate commands/opportunities/evidence/unknowns; bounded results |
| 29 S | Run preflight / Radix, custom | Understand execution bounds | 5 | Ship existing policy limits, source permissions and no automatic launch |
| 30 S | Research settings / existing form | Configure real bounds | 5 | Ship progressive controls for existing policy fields |
| 31 S | Partial-failure inspection / Grafana, custom | Retain useful outputs | 5 | Ship finding and error together, no fake success |
| 32 S | First-run state / custom | Guide missing context | 5 | Ship explicit missing mission/evidence/evaluations |
| 33 | Processing state / custom | Explain work in progress | 5 | Ship current phase, pending/running assignments and elapsed time |
| 34 | Virtualized evidence list / TanStack candidate | Large records | 3 | Use 25-record progressive rendering now; full virtualizer unnecessary |
| 35 | Animated counters / NumberFlow MIT | Count-change feedback | 2 | Reject ambient counting and implied fake throughput |
| 36 | Animated beams / Magic UI candidate | Data movement | 1 | Reject decorative motion, network fiction and additional runtime |

## Shipped composition and shared interaction model

Mission and bounds → inspectable orchestration → selected decision and test → evidence/uncertainty/profit summary → priority table beside critical unknowns → synchronized opportunity map and independent evaluations beneath the table → coverage and cycle changes → saved activity.

The 18 shortlisted patterns ship as one system. Expansion, source previews, evaluator comparison, responsive spectrum, grouped search and conditional rank history are additional integrated behaviors, not separate libraries. Standard buttons, cards and badges are not counted toward the enhancement quota.

`focus`, `expanded`, `inspect` and `inspectKind` join the existing safe URL state. Selecting a map point or table row updates the selected decision, trace, table, unknown highlights and evaluator panel. Evidence and unknown inspection select an explicitly related opportunity. Links retain actual run/candidate versions; native browser history restores selection; analysis return links allow only internal known parameters. Opportunity comparison, filtered tables, legacy research records and downstream unapproved experiment creation remain available.

## Truth and state behavior

- Evidence categories are verification judgments, not numeric source-confidence scores. Segmented markers explain their meaning and source limitations.
- Recency is retrieval age. Refresh due uses saved policy; expiry requires an explicit source review date. Missing and future/invalid dates remain unknown.
- Agreement is family-balanced evaluator preference, not a probability of market success. Illustrative ballots are explicitly labelled.
- The landscape uses recorded rank and categorical verification. A profit-confidence scatter was rejected because the current records lack those values.
- Coverage reports recorded assignments, findings and citations, not the fraction of the market known.
- Diff compares source versions and exact unknown text. Removed unknown text is not proof of resolution; rank histories require matching horizon and opportunity pool within one business/tenant.
- Phase completion marks require saved outputs. Activity comes from actual tasks and receipts. The sample never executes or fabricates source-discovery messages.
- Preflight exposes the existing policy; the existing authorized API continues to enforce permissions and budget. No new research backend or agent framework is introduced.

## Performance, responsive behavior and accessibility

Drawer and command modules load on demand. Small CSS/HTML/SVG marks avoid graph/chart runtimes. Evidence rendering is bounded to 25 rows with progressive expansion; command search caps displayed results after filtering the complete saved set. There is no continuous decorative animation. The existing abortable 5-second active-run polling remains; elapsed time refreshes every 10 seconds only for active missions.

Desktop keeps the navigation and a seamless analytical/context surface. Under 1200px the context track moves below opportunities. Under 900px the decision/test split and summaries reorganize. At 600px and below, scope and limits use an expandable disclosure so the next decision stays prominent. Phones receive structured expandable opportunity rows and a ranked landscape list, full-width source drawers, and existing collapsible navigation. Explicit text, semantic tables/buttons/details, labelled dialogs, focus rings, arrow/Enter/Escape commands and focus restoration support keyboard users. Interaction transitions are 160ms and removed under reduced motion.

The user's later MacBook-style direction is implemented through rounded 16px analytical surfaces, softer controls, a matching command palette and an inset floating desktop inspector. Nested tones and thin borders carry depth. The existing navigation and institutional content remain intact; no decorative operating-system controls are added. Purposeful graphs are the rank-versus-verification map, source recency distribution, recorded rank-dispersion marks and conditional rank-history sparkline.

Verification and final screenshots are recorded in [the implementation report](RESEARCH_INTELLIGENCE_IMPLEMENTATION.md).
