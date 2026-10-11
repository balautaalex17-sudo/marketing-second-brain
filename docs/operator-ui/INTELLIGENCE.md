# Workspace intelligence

2026-09-30 combined Knowledge update: Context navigation is now Sources, Assumptions, Knowledge, Graph and Gaps. Knowledge has **Reviewed claims** and **Evidence library** views. Evidence remains an original observation/result record, with its source, date, limitations and relationship labels; it is not reclassified as a reviewed claim. The library includes an Unlinked only filter, while claim/assumption details show exact linked evidence and original sources. Legacy `section=evidence` addresses still open the library; new links use `section=knowledge&view=evidence`.

The sample can record an observation before a claim exists, then reuse that record through Add evidence. Repeated attachment preserves one record and one relationship. Promotion retains the claim ID, evidence links, source context and review history, and still requires source evidence, a review rationale and explicit validation. Connected mutations retain the existing governed review routes; no new persistent write endpoint or database migration is introduced.

Changed files: `lib/operator/intelligence.ts`, `lib/operator/decision-flow.ts`, `components/operator/intelligence/workspace.tsx`, `components/operator/intelligence/inspectors.tsx`, `app/intelligence.css`, and `tests/unit/intelligence.test.ts`. Verification passed 35 focused tests, scoped lint/TypeScript and seven browser flow checks on desktop/mobile, with no browser errors or failed requests. Captures and the report are in `reports/operator-ui/knowledge-library/`. This supersedes the separate Evidence navigation documented below. Local only; no hosted data changes or deployment.

2026-09-30 update: Confidence badges and filters belong to assumptions. Evidence, results and knowledge show their recorded status, source links and dates instead. Evidence/result inspectors show recorded limitations; absence is labeled "No limitations recorded" and does not claim that none exist. Graph weak points use conflicts or uncertain/unsupported assumptions, never a legacy confidence value on an observation. Research confidence is explicitly labeled as confidence in an interpretation. Existing stored records and review gates are preserved.

Local verification: 34 focused unit checks, scoped lint and scoped TypeScript passed. Six desktop/mobile browser checks passed without page errors; screenshots and the report are in `reports/operator-ui/evidence-confidence/`. The full TypeScript check encountered malformed generated `.next/dev/types/routes.d.ts`, separate from the changed source. No deployment or database writes were performed.

2026-09-26 update: [Decision flow](DECISION_FLOW.md) supersedes the original five-view order below. Context now follows Sources, Evidence, Assumptions, Knowledge; Graph and Gaps remain supporting views. Reported results return to Evidence with their limitations preserved.

2026-09-25. Operate mode. Implement the five user-supplied OperatorDesk references inside the existing application. The connected workspace uses saved, authorized business data. A separate sample preview demonstrates populated frontend states without touching business records.

## Direction contract

THESIS: Make business context inspectable: sources, knowledge, assumptions, relationships and unanswered questions share one navigation and selection system.

OWN-WORLD: Inherit OperatorDesk's black mark and locally hosted Manrope. White sheets, pale gray navigation, graphite text, thin separators and small muted semantic accents follow the supplied references.

STORY: An operator finds a claim, checks its evidence, understands the decisions it affects and identifies the next question to resolve.

FIRST VIEWPORT: Preserve the app header. A 248px sidebar holds Context & reasoning and its five children, other workspace destinations, then Agents. The main sheet holds a compact title, controls and list; a 350px inspector shows the selected record. Graph gets the available canvas. Gaps uses grouped editorial rows.

FORM: Precisely specified reference synthesis, code-led. No concept seed applies: the user explicitly pinned the five structures. The signature interaction is selecting a node to reveal its evidence and fade unrelated relationships without moving the camera.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Implementation plan

1. Define typed view data and adapt existing saved business records without inferring confidence or relationships.
2. Build shared navigation, tabs, filters, inspector, forms and status treatments.
3. Implement Sources, Knowledge, Assumptions, Graph and Gaps; retain existing authorized forms for connected edits.
4. Verify disposable preview interactions, keyboard navigation, desktop/mobile layouts, type checking and affected regressions.

## Boundaries

Sample records are illustrative, not claims about Nexas Work. Preview changes are session-only. No connector is activated, no message is sent, and no experiment is launched. Connected actions reuse existing governed workflows. Missing confidence, relationships, dates and provider capabilities remain explicitly unknown.

## Component architecture

| File | Responsibility |
| --- | --- |
| `lib/operator/intelligence.ts` | Shared TypeScript record/source/edge contracts and a pure projection of the existing authorized knowledge model. No database writes. |
| `lib/operator/intelligence-sample.ts` | Reusable illustrative data, imported only by the sample preview route. Counts are computed from the records. |
| `components/operator/intelligence/workspace.tsx` | Five page compositions, stable sidebar, URL selection, search, filters, pagination and preview-only editing. |
| `components/operator/intelligence/primitives.tsx` | Shared buttons, tabs, badges, search fields, empty states, inspector, sections, SVG icons and native dialog with focus return. |
| `components/operator/intelligence/inspectors.tsx` | Source, knowledge/assumption/decision and gap details with shared evidence navigation. |
| `components/operator/intelligence/graph.tsx` | Static relationship layout, SVG rendering, pan/zoom, focused paths, type/query filters, weak points and a small-screen node list. |
| `app/intelligence.css` | Scoped layout, design tokens, typography, interaction states and responsive rules. |
| `app/preview/intelligence/page.tsx` | Public, explicitly labeled sample, excluded from indexing. |
| `app/(protected)/app/businesses/[businessId]/memory/page.tsx` | Connected entry reusing `loadKnowledgeHub`; older record, agent, evidence and management URLs continue using their existing views. |

## Page structure

| Page | Main view | Inspector and actions |
| --- | --- | --- |
| Sources | Derived summary counts; type/status/search filtering; source table | Provenance, uses, extracted records, decision links; sample refresh/disable; recorded connected sources explicitly disclose unavailable refresh capability. |
| Knowledge | Reviewed claims and Evidence library views; category/status/search filters; Unlinked only evidence filter | Claim details show linked observations and sources; Evidence, Used in and History tabs preserve context. Library records retain limitations, source/date metadata and links. New observations may be recorded or reused in the sample; claims retain governed edit/review flows. |
| Assumptions | Status/confidence filters, paginated list, Graph/List relationships | Rationale, evidence, influenced decisions, validation plan; evidence attachment, research draft, guarded promotion, rejection and archive. |
| Graph | Domain clusters, type/search filters, full/focused scope, weak-point highlighting | Selection fades unrelated records and opens the same inspector without moving the camera. Includes accessible keyboard nodes and a readable mobile node list. |
| Gaps | Critical blockers, Needs evidence and Lower priority groups | Question, known/assumed/missing context, linked decisions, resolution checklist, next action and graph navigation. |

## Shared visual rules

Preserve the incumbent app header, black logo and locally hosted Manrope. Use a continuous white sheet, `#fafbfc` sidebar, `#e9ecf0` dividers, `#20252d` primary text and `#646e7e` secondary text. Selection uses `#eef2f6`; primary buttons use `#2d3745`. Small muted green/amber/red treatments carry written status labels. Category and graph colors are restrained and never stand alone as evidence or confidence. Controls use 5–6px corners; the interface has no decorative shadows or generated imagery.

Desktop has a 248px sidebar and a 340px inspector, with wider Gaps and split Assumptions compositions. Selected inspectors span the content height from below the app header to the bottom edge, including Sources, Knowledge, Assumptions, Graph and Gaps. At intermediate widths, details stack. At 760px and below, navigation becomes a native dialog and explicit selection replaces the list with its inspector. Escape and close restore keyboard focus. Tables hide secondary metadata first; the document itself does not scroll horizontally. Reduced-motion preferences disable transitions.

## Graph choice

Reuse the already installed `d3-force` rather than adding a second graph dependency. A stopped simulation computes positions only when the data changes; explicit reference-fixture coordinates keep the curated sample readable. [D3 documents static layouts using `stop()` and `tick()`](https://d3js.org/d3-force/simulation). React owns accessible SVG nodes and inspectors. Thin links, muted node colors and stable selection avoid a continuously moving graph. The mobile camera shows a closer view; Fit shows the whole map, and Browse graph nodes provides readable 52px rows.

An edge is an explicit relationship between two record IDs. The connected adapter draws only exact persisted citations, never a relationship inferred from similar wording or proximity. Source freshness, numerical confidence, blocked-decision counts and causal results are not invented. No confidence percentage is manufactured from fact status.

## Preview and connected behavior

Run the existing app and visit `/preview/intelligence?section=sources`; the `section` parameter also accepts `knowledge`, `assumptions`, `graph` and `gaps`. Selection is addressable via `selected`. In-memory preview edits survive client-side page navigation and reset on browser reload. Sample promotion requires linked evidence and explicit review. Creating research or a test produces a local draft, never an external action.

The connected entry is `/app/businesses/<businessId>/memory?section=sources`. It uses the existing authenticated loader and tenant checks. Mutating controls route through existing governed record/management screens; this change does not introduce new persistent mutation endpoints or connector refresh services. Authenticating and verifying against a hosted business remains a separate check. No production data was changed; the UI was later published to protected Preview on 2026-09-26.

## Verification

The first production build, scoped lint and TypeScript checks passed. Four focused test files passed 22 checks, including source provenance, exact-citation edges, unknown confidence, failed reads and existing workspace regressions. Disposable local browser checks exercise all five pages at 1536px and 390px, search/empty/filter states, editing and deletion, source controls, evidence attachment, guarded promotion, research drafts, graph controls, gap resolution, mobile navigation and focus return. Browser output is stored in `.impeccable/review/intelligence/verification.json` and screenshots alongside it. No hosted database writes or model/provider calls are part of these checks.

Final verification after the graph and focus fixes: production build including TypeScript passed; scoped lint and the 22 focused tests passed again. The browser report records 19 successful page/interaction checks with no console or page errors, including recovery after deleting the last item on page two. A fresh general reviewer, used because the dedicated Impeccable reviewer type was unavailable, returned `ship` for all four scored fixes: mobile graph usability, desktop graph bounds, inspector metadata placement and design persistence. That verdict covers the fix batch, not an unbounded whole-product review. The dedicated documenter type was also unavailable; a fresh agent applied the degraded documenter instructions and merged the actual design into `DESIGN.md` and `.impeccable/design.json`, preserving unrelated Work guidance. No raster assets ship with this surface.

Next user check: open the sample preview, inspect a source, select a graph node, and complete one gap's checklist. Then use the connected memory route with an authenticated business to verify its actual saved evidence and existing review workflows.
