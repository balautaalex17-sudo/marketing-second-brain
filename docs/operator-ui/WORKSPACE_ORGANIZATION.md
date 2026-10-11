# Workspace organized around user jobs

## Current modern workspace, 2026-09-30

The user asked for an intuitive professional layout, including a business that begins with no sources or settled idea. Three independent Luna proposals agreed on the main areas and the learning loop; they differed on where supporting records should appear. The accepted table and implementation use:

| Area | Primary tasks | Supporting views |
| --- | --- | --- |
| Intelligence | Research, Assumptions, Knowledge | Research: Questions, Market, Customers, Competitors, Gaps. Knowledge: Reviewed Claims, Evidence Library, Source Library, Knowledge Map. |
| Strategy | Overview, Direction, Opportunities, Priorities, Roadmap | Direction: Direction and Growth Constraints. |
| Execution | Production, Experiments, Performance | Production: Work Queue, Campaigns, Creative Assets, Live Operations. Performance: Results, Insights, Decision Review. |

Start in Research with a question about demand, customer needs or an initial business idea. Existing sources and a planning cycle are optional. Research can refine an idea and audience, produce findings, and inform assumptions and opportunities. Reviewed assumptions can become knowledge through the existing explicit validation. Strategy makes choices; execution tests or delivers them; results return as evidence. This is a loop with several entry points, not a compulsory sequence or an automatic promotion rule.

Only the current area's primary tasks expand in the sidebar. Each page has a stable area/task location, a matching heading and relevant supporting views. Agent roles stay in a disclosure. Research's overview is optional so questions and creation appear first, with unused status filters omitted unless selected by a saved URL. All eight delivery views keep their original identifiers and addresses; direct links highlight their parent task. Opportunities belongs to Strategy while retaining its existing research-owned route and records. Existing source, evidence, map and selected-record links remain available. The modern unqualified memory entry redirects to Research; explicit knowledge and legacy requests retain their destination.

Implementation: `lib/operator/workspace-navigation.ts`, the shared intelligence navigation/shell, owning research/strategy/delivery workspaces, and `app/workspace-navigation.css`. No domain-state schemas, data services, approval rules or hosted data changed. The older organization below remains historical context and applies to legacy surfaces.

### Verification

57 focused unit checks passed across navigation, intelligence, research, strategy and delivery models; the eight navigation checks passed again after the test helper correction. Scoped TypeScript and lint passed. Twelve browser checks on the local sample at `http://localhost:4311` covered research entry/support views, optional summaries, constraints, opportunities, all eight execution views, the Evidence alias, mobile navigation and focus return, widths of 320/390/768/1440px, and an empty planning fixture opening a research-question editor with zero planned sources. No runtime console errors, page errors or unhandled request failures were recorded. Connected paths have routing assertions and source type checks; authenticated hosted saving was not exercised. No deployment or external writes occurred.

Screenshots and verification: `reports/operator-ui/intuitive-layout/`. Images are original Playwright browser captures of local illustrative fixtures, with no generated raster content. Development chrome is hidden for the preview; application content is preserved. The mobile navigation and workspace identity alignment defects found during visual review were repaired. Real-user testing is still needed to assess discoverability, especially the main-area labels and placement of supporting views.

The finish review found no remaining navigation defects in the inspected scope. The first code check exposed a TypeScript inference issue in the test's mixed tuple flattening; comparing view IDs fixed it. The full repository/generated-route check was not part of this scoped verification.

2026-09-20. The user rejected a resource browser with a separate six-stage workflow and asked for the whole Workspace to represent approachable parts of the growth process, preserving the design and Agents. They explicitly requested Chat with Pro to decide the organization.

## Decision and source

An actual ChatGPT consultation used Chat mode and the visible `6 Pro` setting, then returned a five-area recommendation after 5m 58s. [Private consultation](https://chatgpt.com/c/6ab000e1-de74-83eb-a2c9-c3932532ac8c). The browser extension denied screenshot upload; Pro received a detailed textual description of the user screenshot, current navigation, working capabilities and constraints. The source screenshot remains the visual authority. Pro's advice is a proposed product structure, not an independent runtime audit.

| Area | User question | Local views |
| --- | --- | --- |
| Next actions | What needs me now? | Needs you; In progress |
| Business & offer | Who pays for what, and what do we know? | Summary; Open questions; Guidance |
| Growth plan | What should we try, and why? | Current direction; History |
| Create & test | What are we preparing or trying? | In preparation; Awaiting review; Attempts |
| Results & learning | What happened, and what should change? | Outcomes; Learning to review; Saved lessons |

These are recurring jobs, not sequential gates. Replace Collections with these five destinations; retain Agents and the original app shell. Local tabs narrow the selected job instead of duplicating the sidebar. Search remains a way to inspect all record types. Sources appear with claims and recommendations, and remain searchable. Existing URLs and version histories remain available.

## First use and recovery

Workspace opens Next actions. Use the existing flat grouped list and optional inspector, not a new dashboard or card grid. Each item names a recorded issue, its status, what it affects, and an existing authorized recovery action. The first screen answers what needs input before showing the full inventory.

- Missing input and assumptions reduce certainty; do not call them failures or universal blockers.
- Awaiting approval identifies the current work version and review.
- Unavailable setup shows the actual service/account/policy message without inventing a cause.
- Active work belongs in In progress, based only on saved activity.
- Failed work exposes its saved failure and directs the operator to recovery controls.
- Unknown external outcomes require reconciliation; no blind retry. Missing result evidence does not prove a failed experiment.
- Counts describe a single record type and state. There is no combined health score, resource-based completion percentage or implied all-clear.

For the user's illustrative situation, unknown paying customer/offer are missing inputs, two saved drafts remain drafts, absent results remain absent, and an unavailable AI connection affects only AI-dependent actions. Preserve business facts and provenance. Do not manufacture these example rows when actual records do not support them.

## Implementation boundaries

Reuse persisted business records, judgment runs, execution records and authorized forms. The six internal stages remain a projection used for exact deep links and control selection, not primary navigation. Changes of direction preserve parent runs; preparation preserves the exact run/work link; approvals and outcomes use their recorded versions. No runtime activation, new permission, migration, publishing or spending is introduced.

Pro suggested independent manual goal entry. The existing system stores reasoning goals in runs and business objectives in saved guidance; do not imply a new standalone goal store exists. Manual business edits remain accessible while starting AI reasoning requires its existing account and policy configuration.

## Acceptance

1. The original visual shell, black logo, typography, neutral surfaces and Agents remain intact.
2. First opening shows real next actions, not the resource library or numbered six-step strip.
3. Users can distinguish missing input, waiting approval, unavailable setup, running, failed and uncertain outcomes.
4. Every actionable item leads to its actual record and appropriate recovery control; reads failing are visible rather than treated as empty success.
5. Facts, sources, instructions, work, lessons and historical links remain accessible within the new organization.

This decision supersedes the primary navigation described in [the first operational flow](WORKSPACE_FLOW.md); its persistence, provider and approval boundaries continue to apply.

## Verification, 2026-09-20

Implementation: `components/operator/knowledge/knowledge-hub.tsx`, `workspace-areas.tsx`, `workspace-flow.tsx`, `lib/operator/workspace-actions.ts`, `app/workspace-areas.css`, and the authenticated execution/memory routes. The existing judgment component hides its duplicate history selector inside the organized flow. Open-question details link to the existing assumption form with the selected question prefilled.

The focused suite passed 61 checks, then the recovery fix added one test and the affected 22 checks passed. TypeScript, scoped lint and the local production build passed. Disposable browser fixtures verified five-area navigation, contextual plan history, exact work selection, editing access, requesting a version-specific review, seeing that work in Awaiting review and Next actions, saved learning, mobile navigation and Escape focus return. At 390px and 320px, document width matched the viewport. No live model/provider calls or hosted business writes were used.

The fresh finish review found two recovery issues, now corrected: execution read errors use a real reload, and unavailable selections link to the relevant history/work/results view instead of referring to a hidden selector. Targeted browser clicks verified those recoveries. The single design-detector pass reported advisory token/type differences only. Evidence is in `.impeccable/review/organization/`, excluded from deployment. The browser's full-page export introduced scaling artifacts, so review captures use settled viewport screenshots of the internally scrolling workspace.

The original reviewer could not resume because the agent thread limit was reached. A replacement reviewer independently inspected the two source corrections and three recovery captures, scored both resolved, and returned `ship` for those findings. `DESIGN.md` and `.impeccable/design.json` now document the five-area organization through a scoped merge, preserving palette and tokens.

Preview: [Open Nexas Work](https://marketing-second-brain-beta-hmk1iuvhr-nexuswork.vercel.app/app/businesses/e12dfd26-bb65-4730-899f-d62a50e250e9/execution). Deployment `dpl_FuuxVj2pRoBhWyxki3QWYRLTKZGZ`, READY. Cloud build and TypeScript passed. Ten authenticated hosted reads returned HTTP 200 with expected shell and content: Next actions, Business & offer, Open questions, Growth plan, Create & test, Results & learning, existing work composer, missing exact run, Research agent instructions, and the prefilled assumption form. Health returned ok. The upload audit excluded credentials, environment files and test captures. This was a direct working-tree Preview deployment, without Git push or production promotion; final documentation can postdate the source upload. Existing Vercel protection and hosted AI activation requirements remain.

Next user check: open Next actions, inspect one business question, then open Create & test and review a saved draft. Live account/model work remains separately configured.
