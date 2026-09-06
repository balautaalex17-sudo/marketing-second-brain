# Operator Desk continuation handoff

## Open this workspace

`C:\Users\cycla\Documents\ChatGPT\Second Brain\operator-experience-v1`

- Repository: `balautaalex17-sudo/marketing-second-brain`
- Branch: `feat/operator-experience-v1`
- Baseline / current HEAD: `8967a245ee4155dd05c848b88617c74c34138210`
- `origin/main` was fetched and verified at that baseline before editing on 2026-09-05.
- All UI work is currently **uncommitted**. Do not reset, clean, overwrite, or switch away from this worktree.
- Original checkout: sibling `marketing-second-brain`, branch `feat/paid-ads-canary-readiness`, initially clean. Preserve it.
- Disposable baseline checkout: sibling `operator-ui-baseline`, detached at the baseline. It has its own `.next` and a dependency junction to the feature worktree.
- No push, deployment, live provider writes, spending approval, or real spending occurred.

The user requested a handoff while implementation was in progress. Workers stopped and returned partial handoffs. Continue the original build mission; this is not a finished product or a passing release candidate.

## Mission and latest direction

Build a coherent, responsive marketing operator application, not a static prototype. Primary navigation: Overview, Business, Data, Experiments, Activity, Settings. Primary journey: business state → fact/blocker review → manual Measurement import/review → evidence-backed diagnosis → proposal comparison → traceable Ledger draft. Reuse existing governed Next.js/React/TypeScript/Supabase/Zod services, with thin presentation adapters only.

Read repository `AGENTS.md`, `OBJECTIVES.md`, `STATE.md`, relevant release reports, and [DESIGN.md](DESIGN.md), [CONTRACTS.md](CONTRACTS.md). No CLAUDE.md was found in the repository. User teaching preference: explain a change in 2–3 simple sentences before implementing; define a new concept once. Use English, concise communication, no em dashes in assistant prose. User's learning log is `C:\Users\cycla\.claude\learning.md`; it has not yet been updated this task.

Latest steering: **search Dribbble and Pinterest for excellent similar apps and borrow their design closely**. Search started, but the new references have NOT yet been visually inspected or incorporated. Public Dribbble text inspected:

- [Robin Holesinsky inbox composer](https://dribbble.com/shots/26108123-Email-app-dashboard-inbox-composer): split views, categorical labels, compact hierarchy.
- [Saiham H. sales dashboard](https://dribbble.com/shots/27264088-SaaS-Sales-Dashboard-UI-Analytics-Admin-Panel-Design): structured business analytics, restrained green palette.
- [Filllo Closr unified inbox](https://dribbble.com/shots/27322893-CRM-Unified-Inbox-UI-Email-Management-for-Sales-Teams-Closr): contextual rows and inline reference indicators.
- Pinterest pin `1111263276819786628` returned HTTP 403. Pinterest browser inspection was interrupted by the user before it ran. Do not claim it was viewed.

Continue a bounded visual search and inspect actual reference images. Preserve truthful data and functioning controls; do not import logos/proprietary assets or fabricated charts. Parent retains final visual decisions. Requested parent was Astra xhigh, but parent model configuration was not independently observable. Worker configurations are recorded in [agent-usage.jsonl](../../reports/operator-ui/agent-usage.jsonl); usage/cost unknown. No Sol Advisor or recursive workers.

## Running local environment

- Feature dev server: `http://localhost:3100`, last observed listening process 33172.
- Baseline dev server: `http://localhost:3101`, last observed listening process 30800.
- Servers may persist across sessions; check listeners before starting/restarting. Both use Next webpack dev, separate `.next` directories.
- Local Docker Supabase already running: API `http://127.0.0.1:54321`, PostgreSQL 54322, container `supabase_db_marketing-second-brain`.
- `.env.local` contains local Supabase configuration. Never print or commit it.
- Ignored `.operator-ui/local-fixture.json` contains synthetic IDs and local credentials. Read privately for browser login, do not print passwords.
- `node scripts/operator-ui/local-fixture.mjs` creates/reuses only an isolated local Fieldwork tenant, with five synthetic users: owner, admin, editor, active viewer, revoked member. Revoked user retains tenant membership but has no business membership.
- Seed includes seven facts (including canonical GROWTH_BUSINESS_MODEL/ECOMMERCE), one EUR72 candidate conflicting with EUR80 price, approved purchase event and three metric definitions. Financial aggregate values in the JSON manifest are scenario data, not seeded canonical financial rows.
- No local database reset performed. Fixture uses Auth admin + scoped Docker psql because service_role REST table access was denied. No privileges changed. Review fixture guard/idempotency before extending.
- Use `npm.cmd`, not `npm`, from PowerShell (npm.ps1 is blocked by execution policy). Dependencies installed with `npm.cmd ci`.

## Implemented so far

Parent-owned:

- `app/operator.css`: shared neutral/white/graphite/teal tokens, responsive shell and components. System Segoe UI, accessible state text, no animation dependency.
- `components/operator/`: shell/business switcher, Overview, shared primitives, evidence inspector with URL references/Escape/focus return, confirmation dialog, synthetic Activity/Canary components.
- `lib/operator/contracts.ts`, `overview-service.ts`, `demo-fixtures.ts`: presentation contracts, authenticated Overview service composition, coherent synthetic Fieldwork evidence.
- Authenticated `/app` layout uses Operator Desk shell; `/app` redirects to businesses. Business root is Overview.
- Real Activity page reads scoped Measurement imports, ingestion, memory transitions and Ledger records. Canary page is explicitly disabled. Error/not-found recovery pages added.
- Demo shell and `/demo/fieldwork` Overview work. Other demo routes are incomplete.

Business worker:

- `lib/operator/business-service.ts`; `components/operator/business/{business-brief,candidate-review,confirm-fact-form,reviews}.tsx`; protected business `brief/{actions,page}.tsx/ts` and `reviews/page.tsx`.
- Living brief, evidence source review, scoped/stale candidate checks, separate canonical fact confirmation, unified Product/Measurement review reads.
- **Settings and demo Business/Reviews/Settings are not implemented.**

Data worker:

- Updated existing `measurement/page.tsx`, `components/measurement/{manual-import-wizard,import-review}.tsx`.
- Preserves governed file import/mapping/validation/explicit commit/quality/snapshot actions. Shared components, plain-language definitions and technical disclosures added.
- `components/operator/data/demo-data.tsx` exports `DemoData({scenario})`. Supports healthy/missing-costs/stale/failed and browser-local simulated import/review/commit. **Not wired to a route.**

Decision worker:

- `lib/operator/diagnosis-service.ts`; `components/operator/decisions/{diagnosis,experiments}.tsx`; protected diagnosis/experiments routes; demo diagnosis/experiments routes.
- Exports `Diagnosis`, `DemoDiagnosis`, `Experiments`, `DemoExperiments`, `loadDiagnosisView`, `loadLedgerView`.
- Real diagnosis calls authenticated existing evidence/diagnosis services without client-built structured signals. Real Experiments reads Ledger history and displays missing candidate composition as a blocker.
- Demo comparison uses pricing clarity vs five-customer interviews. Browser-local draft save/material-change logic written but not validated.

## Known integration issues before any final gate

1. Business service imports Product confirmation types from `confirmation-service`; that module does not re-export them. Import types from `confirmation-queue`. Check RecordList type compatibility.
2. Check client/server boundaries: business client components must not import executable helpers from a `server-only` service. Move pure formatting helpers to a client-safe file if required.
3. Protected diagnosis/experiment pages construct JSX in try/catch, triggering `react-hooks/error-boundaries`. Catch service reads separately, then render outside catch.
4. DemoData and DemoExperiments use synchronous state updates in effects, triggering `react-hooks/set-state-in-effect`. Use proper browser-store subscription / derived state, and test hydration/persistence.
5. No Settings route yet. Destructive controls were removed from Overview but still exist in legacy `/memory`; move governed export/membership/erasure into Settings, preserving required confirmation, and retain safe old URLs.
6. Wire demo Business, Data, Review inbox, Activity, Settings and Canary routes. Parent exports `DemoActivity` and `DemoCanary` in `demo-operations.tsx` but they have no route yet.
7. Synthetic fixtures must remain visibly synthetic, including local database workspace. Current real shell says Business workspace even for local fixture; improve explicit environment display.
8. Non-business shell currently maps all primary nav entries to business list when no business is selected. Replace with clear collection navigation.
9. Home, `/dashboard`, business collection/create and legacy research/memory pages still contain old foundation copy/layout. Provide proper entry/redirects within scope.
10. Inspect mobile inspector positioning/focus, menus, long names/excerpts and confirmation dialog IDs. No complete keyboard/accessibility validation yet.
11. Next dev auto-appended a block to AGENTS.md and changed next-env.d.ts imports to `.next/dev/types`. These are generated changes, not intended project-rule edits; review before final commit.
12. Format parent-written files. Several new files are intentionally unformatted pending integrated formatter pass.
13. Handoff-time TypeScript check also found `lib/operator/diagnosis-service.ts:62` calls `diagnoseGrowthFromDecisionEvidence` with one argument although it requires two. Inspect the existing dependency composition before fixing; do not substitute test authority.

## Hard backend boundaries

Existing real services: Product confirmation/membership/lifecycle; Measurement M2 import/commit/definitions/quality/snapshots; Decision Evidence and Growth Diagnosis; authenticated Ledger reads; atomic Ledger DRAFT adapter.

**Missing production `proposeCandidates` provider.** Do not fabricate a production plan or bypass `createProductionAtomicLedgerDraftAdapter` to make Save work. Real proposal generation/draft construction remain BLOCKED_BY_BACKEND until valid production composition exists. A substantial domain change needs a separate patch proposal. Simulation can demonstrate comparison and persisted browser-local drafts.

Production observability read stream, provider/vault composition, paid runtime dispatch/monitoring and live account authority are absent. Show unavailable/unknown, not fake activity. Never enable paid runtime, execute provider calls or create real spending approvals.

## Verification actually performed

- Dependencies installed; initial shell/Overview TypeScript check passed **before worker integration**.
- Playwright captured before home/login and, after correcting a navigation timing race, original authenticated Overview/Business/Data using port 3101.
- Feature demo Overview rendered at 1440/768/390 and screenshots were inspected by parent at desktop and mobile. First critique: supporting text too small, brief too dominant. Font sizes/brief density adjusted after capture; recapture required.
- Authenticated new Overview loaded and survived reload with local owner. Product/Measurement service reads succeeded. No auth source change was needed.
- Fixture bootstrap reran successfully: five tenant memberships, four business memberships, active viewer present, revoked member absent, no paid approvals.
- Data worker Prettier passed its four files. Its targeted lint failed on effect state; its typecheck failed on unfinished integration. Decision worker lint failed on issues above. Business worker ran no tests.
- Full repository check, current integrated TypeScript/lint/build, browser journeys, role matrix, database gate, keyboard/contrast/zoom review and final visual critique are **not completed**. Do not reuse historical test counts.
- Handoff-time `npm.cmd run typecheck` was executed and **failed with eight errors**: missing Product type exports, resulting implicit-any parameters, and the missing diagnosis-service argument described above. `git diff --check` passed (only CRLF normalization warnings). This supersedes the early shell-only typecheck result for the current working tree.
- Screenshots: `reports/operator-ui/screenshots/`. `scripts/operator-ui/capture.mjs before` expects baseline app at OPERATOR_BASE_URL; calibration captures demo Overview. Add `caret: "initial"` to screenshots to avoid Playwright modifying form styles before hydration, which caused baseline dev hydration warnings.

## Continue in this order

1. Inspect current diff and this handoff; complete the requested Dribbble/Pinterest visual inspection.
2. Resolve compilation, lint and server/client boundaries. Keep shared styling under one integration owner.
3. Finish missing P0/P1 pages and demo routes. Preserve honest backend blockers.
4. Test a real local business review/import journey, role/direct-mutation/isolation/revocation behavior, duplicate submission and stale state. Test synthetic draft persistence and paid stop states independently.
5. Capture and inspect all requested screens at 390/768/1440; finish keyboard, zoom, focus, reduced motion and contrast checks.
6. Serialize full `npm.cmd run check` (regenerates candidates), production build, browser tests and relevant local database tests. Never modify frozen knowledge, benchmark answers or PHASE_3_MASTER_EXECUTION_PROMPT.md. Review generated diffs.
7. Update concise IMPLEMENTATION report, root state/changelog/experience only where required; record actual routing/tests and backend/external gates.
8. Prepare a feature-branch commit after review. No main push, deployment, provider authorization or spending.

Current verdict: **PARTIAL_IMPLEMENTATION**. No final feature commit exists.
