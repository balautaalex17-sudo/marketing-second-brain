# Strategy & priorities

2026-09-27 update: [Research & opportunities](RESEARCH_WORKSPACE.md) now shares this planning record. Investigations open linked research questions, validated findings are available to strategy decisions, and an opportunity handoff creates a candidate that still needs approval. Outcome review can explicitly request review of related priorities.

2026-09-26 update: the shared [Decision flow](DECISION_FLOW.md) connects validated Knowledge to Direction, Bottlenecks, Priorities, Roadmap and Results, then back to Evidence. Focus remains a summary of the plan.

2026-09-26. Operator Desk extension. The supplied references define five different compositions inside the established shell; their numbers and dates are illustrative.

## Direction contract

THESIS: One inspectable plan links strategic choices, evidence, possible constraints, explicit decisions and approved commitments.

OWN-WORLD: Preserve the existing Operator Desk header, workspace identity, agents, locally hosted typeface and Context sidebar. Inherit white sheets, restrained slate text and controls, fine dividers and small semantic status labels.

STORY: Start with the current focus, inspect an approved strategy choice or provisional diagnosis, compare candidate responses, then allocate approved commitments without conflating approval with execution.

FIRST VIEWPORT: Focus is a calm objective, state strip and attention list with compact secondary context. Direction is a continuous five-section document. Bottlenecks combines a business journey and selected diagnosis. Priorities is dominated by a flat table. Roadmap uses a lightweight dependency path and Now / Next / Later columns. Inspectors open only for explicit selections and resize the wide-screen main area.

FORM: Precisely specified reference synthesis, code-led extension. The signature interaction is following one stable priority identity from evidence through approval into Roadmap, retaining URL selection and filters. On narrow screens, the same inspector becomes a native modal dialog with keyboard focus containment.

FINISH: Fresh review and documentation complete the extension. Preserve the incumbent DESIGN.md and design.json unless a verified system change requires an update. No image assets were produced.

## Design preservation

The finished extension was checked against `PRODUCT.md`, root `DESIGN.md`, `.impeccable/design.json` and the existing Strategy implementation. `workspace.tsx` and `editor.tsx` reuse the Context shell and its buttons, badges, search, icons and dialogs. `app/strategy.css` retains the inherited local Manrope family, white sheets, slate controls, fine dividers, small semantic labels and blue keyboard focus. The five connected views follow the direction contract; their compositions remain local to Strategy.

The observed Strategy type ramp is a 27px page title (24px on phones), 22px section titles, an 18px inspector title and predominantly 12–13px controls and record text. The Focus objective uses a local 32px emphasis (28px on phones). Main content uses a 30px desktop inset and 18px phone inset; explicit selection adds a 340px desktop inspector spanning the content height from below the app header to the bottom edge on all five tabs, then a native modal at 1150px and below. Roadmap columns stack on phones, while the priority table and business journey retain horizontal scrolling. These are feature observations, not new global tokens.

Root `DESIGN.md` and `.impeccable/design.json` remain unchanged. The Working Type, Meaning Before Color and Flat Sheet rules continue to govern the extension. Pre-existing documentation drift remains unmodified: the sidecar's `narrative.rules` array is empty although `DESIGN.md` contains named rules. The existing source descriptions and scoped Work/Context differences are not rewritten by this ordinary extension. No decorative eyebrow, raster asset or new shared visual rule was canonized.

## Architecture and boundaries

- Connected route: `/app/businesses/[businessId]/strategy?tab=focus&cycle=...&selected=...`. All five tabs, selected records, search, filters and sorting use URL state. The existing sidebar points here. Legacy planning URLs without an explicitly selected reasoning run redirect here; saved reasoning URLs retain their original workflow.
- `lib/strategy/contracts.ts` validates command inputs and one versioned planning aggregate per business. Choice revisions, diagnoses, candidate proposals and commitments share cycle identity. A commitment is attached to the existing priority ID, rather than copied into another list.
- `lib/strategy/model.ts` implements draft/apply, decision, dependency, capacity, investigation and outcome-review rules. Counts, attention, Focus and roadmap allocation derive from that aggregate. All mutations append actor, timestamp, rationale, context links and strategy version.
- `lib/strategy/service.ts` uses `loadOperatorBusiness`, `loadKnowledgeHub`, `connectedIntelligence`, saved judgment runs, `loadExecutionWorkspace`, and the existing execution command validation. It imports recorded candidates, ranking factors and provisional mechanisms without running a model. Missing measurements remain unset. Context references open existing records.
- The database migration adds `strategy_workspaces`, immutable `strategy_workspace_revisions`, a membership-scoped read RPC and a service-only save RPC. Writes re-check current membership, lock the business plan, compare revisions, preserve history, and atomically create linked execution/research drafts with the existing execution RPC. Client roles receive read-only grants under the existing business RLS helper. Approval is restricted to owner/admin, draft work to editors and above, and archived businesses are read-only.
- Connected writes never fall back to browser storage. If the migration or execution storage is unavailable, the interface reports the failed operation. It never starts work or grants publishing/spending authority.
- `/preview/strategy` uses a clearly labelled shared fixture and browser-only storage, separate from authenticated records. Its research and execution drafts are inspectable sample records; full execution controls belong to the authenticated Create & test workflow. The Context sample contains a linked provisional first-session measurement, distinct from its existing customer interview examples.
- The preview shell's Overview opens `/preview/overview`, a sample landing page linking Context & reasoning with Strategy & priorities. The real `/workspace` remains an honest empty state until a business is connected.

## User flows

- Direction edits save draft revisions first. Review compares approved/proposed fields and lists downstream commitments. Applying increments strategy version and flags existing approvals for review without rewriting execution.
- Bottlenecks separates measured observations from possible contributors. Each stage keeps metric definition, cohort/window, provenance, freshness and assessment. Causes expose evidence, counter-evidence, alternative explanations and checks.
- Priority approval is idempotent with respect to commitment identity and enters Next. Request evidence creates one linked research draft. Deferral requires rationale plus a review date or observable condition. Conditions are manually reviewed; no monitor is implied.
- Allocation to Now checks defined capacity and unresolved dependencies. Completion can resolve dependent readiness without launching it. Linked execution status is derived from the existing record; an unavailable linked record remains Unavailable and cannot satisfy a dependency through manual completion. Manual implementation completion retains a distinct pending outcome review.
- Focus has a stored review point per actor. Changes to linked record versions or their underlying source versions flag approvals on read; the next saved revision records that review requirement. Revision history remains immutable.

## Verification

Local commands and results are recorded at task completion below. The browser configuration rejects non-local hosts. Database checks run in an empty temporary PGlite PostgreSQL instance with disposable tenants, members and the actual planning/execution SQL; they never connect to hosted storage.

```powershell
npm run typecheck
npm run lint
npm test
npm run build
npx playwright test --config tests/strategy/playwright.config.ts
# PGLITE_TEST_MODULE points to an installed @electric-sql/pglite entry point outside this repository.
node tests/strategy/verify-db.mjs
```

### Completion record: 2026-09-26

- Typecheck, scoped lint and the final production build passed. The focused unit, service and regression run passed 53 tests across six files, including six server integration tests. Nine browser scenarios passed at desktop 1536px and phone 390px. The disposable PGlite run passed 24 checks using the actual planning and execution migrations.
- All 12 refreshed captures were recorded locally under `.impeccable/review/strategy-{focus,direction,bottlenecks,priorities,roadmap,inspector}-{1536,390}.png` and are excluded from this source commit. Representative desktop Focus, phone Roadmap and phone inspector captures were inspected for this documentation pass. The fresh review accepted the remaining scope and confirmed all three requested fixes: dependency-ordered Focus with distinct sample reasons, explicit execution counts in Now with Waiting in Next, and removal of the Bottlenecks eyebrow. Final disposition: ship for the scored fixes; no introduced regressions reported. General fresh agents performed review and documentation because dedicated impeccable roles were unavailable.
- The local production preview at `http://127.0.0.1:4311/preview/strategy` returned HTTP 200; a fresh isolated browser found the Strategy and Focus headings with zero page errors. This verifies the local sample, not authenticated persistence.
- Repository-wide checks remain non-green for unrelated existing failures: lint reports three `no-require-imports` errors in `.operator-ui/check-channels-upload.cjs` and `.operator-ui/start-channels.cjs`; the full test run has four homepage/Context source-contract failures across `tests/integration/product-brain-candidate-5-contracts.test.ts`, `tests/integration/product-brain-persistence-contracts.test.ts` and `tests/smoke/route-contracts.test.ts`.

## Deployment and integration limits

The additive migration `supabase/migrations/20260925205540_strategy_workspace.sql` is included as source and remains unapplied to the hosted database. The app was later published to protected Preview on 2026-09-26; connected persistence requires applying and verifying the migration through the project's approved release workflow. The temporary database test uses minimal existing membership fixtures; it does not certify the entire hosted schema. Hosted migration checks and authenticated browser mutations were not run.

The Vercel production deployment `dpl_6bkeKwVmc4PN3CJZCd2utn895rot` includes the sample Overview landing page. Hosted checks confirmed its Context and Strategy links and the unchanged empty `/workspace`; `/api/health` reports `supabaseConfigured: false`. No hosted database migration or authenticated persistence check was performed.

No automatic diagnosis generation, causal validation, metric connector, background condition monitor, campaign launch, paid model call or production database mutation is introduced. Existing saved reasoning is imported explicitly. New business stages are operator-defined rather than inferred from an unsupported funnel. A completed implementation is not automatically a successful business outcome or a promoted learning.
