# Second Brain beta deployment

## Research-first three-area layout, 2026-10-03

- Production is READY at [the stable workspace address](https://marketing-second-brain-beta.vercel.app/preview/research?tab=research), deployment `dpl_GjJamXfNJnciMwe3FuhYth3tLtRJ`, explicitly promoted after candidate verification. Stable-alias inspection resolves to that exact deployment. The rollback deployment is `dpl_DMvwizX7eKA5skDGn4QqdkEW9Fkc`.
- Source was audited against the preceding production upload, then frozen in an independent clean detached checkout at `12e761fff293261e187ec21c90ffcf8d3c02b95f`. This is a local release snapshot of the approved working copy, not a commit or push on the primary working branch. Upload differences contain the workspace UI, evidence/knowledge presentation, tests and documentation. All 1,493 regular uploaded source hashes match the audited snapshot. Environment files, credentials, runtime folders and verification captures were excluded.
- Includes Intelligence, Strategy and Execution with Research first, contextual supporting views, optional summaries and the repaired mobile navigation. All eight Execution workflows and legacy Evidence addresses remain reachable.
- The 57 focused tests, documentation validation, scoped lint and local production build with full TypeScript passed. The cloud production build reached READY in about 80 seconds. Seven hosted browser scenarios passed on the unique candidate and again on the stable address, covering research entry, Strategy, all eight Execution views, the Evidence alias, mobile selection/focus/search and 320/390/768/1440px layouts. Browser checks recorded no page, console or unhandled request errors. CLI health returned HTTP 200/`status: ok`; the immediate deployment-specific runtime-error scan returned zero entries.
- Production protection remains enabled. Health reports `supabaseConfigured: false`, and production has no environment variables configured. This publishes the labelled browser-local sample interface; authenticated business saving remains unavailable. No database migration, hosted business-data write, provider action or spend occurred.
- Verification evidence is in `reports/operator-ui/prod-layout-20261003/`. Release documentation was updated after upload. Screenshots are original protected-production browser captures with no application-content edits.

## Delivery workspaces production UI, 2026-09-29

- The current working tree was uploaded to protected Vercel Preview `dpl_Hhbkuwf5QXGyBUcdbevb8WsPx9jV`, then built as production deployment `dpl_DMvwizX7eKA5skDGn4QqdkEW9Fkc` (READY). The deployment was promoted to [the stable beta address](https://marketing-second-brain-beta.vercel.app/preview/delivery?tab=work). No Git commit or push was made. The pre-promotion stable deployment was `dpl_Bvs7qak9sRBYrtvWNCF3Z788pLFB`.
- The dry upload contained 1,500 entries and excluded local environment files, credentials, `.operator-ui` files and review captures. The new Delivery route and source migration were present. Local verification covered 61 focused tests, 26 disposable PostgreSQL checks, ten browser scenarios, scoped lint, TypeScript and the production build. Vercel Preview and production cloud builds reached READY.
- The stable address resolves to the new deployment. Hosted `/preview/delivery?tab=work` and `/api/health` returned HTTP 200; the Work response contains the labelled sample workspace. An immediate post-deploy Vercel runtime-error query found zero errors.
- The production environment has no Supabase variables. Health reports `supabaseConfigured: false`; authenticated connected saving is unavailable. The live Supabase project lacks the Strategy and Delivery migrations, which were not applied in this release. No provider action, spend, database mutation or permission change was made. The existing production protection remains enabled.

## Full-height detail panels, 2026-09-26

- Production deployment `dpl_BRCyzWvMJFBBEUfx3tzW9hwkpRys` is READY at https://marketing-second-brain-beta.vercel.app.
- Selected details span the workspace content height in all five Context views and all five Strategy tabs on desktop. The existing phone inspector and modal behavior remains.
- Local and cloud production builds passed. Local and live browser geometry checks passed at 1918px and 1200px across all ten views and at 390px for Context and Strategy, with no page errors or document overflow. Live health returned `status: ok`, `supabaseConfigured: false`.
- No migration or production data write was made. Connected data and Strategy persistence remain unavailable and unverified.

## Production release and Overview fix, 2026-09-26

- Production deployment `dpl_6bkeKwVmc4PN3CJZCd2utn895rot` is READY and aliased to https://marketing-second-brain-beta.vercel.app.
- The local Playwright click-through passed. Live `/preview/overview` returned HTTP 200 with Context and Strategy links; `/workspace` returned HTTP 200 and retained its honest empty state. Health returned `status: ok` and `supabaseConfigured: false`.
- No database migration was applied. Connected production data and Strategy persistence remain unavailable and unverified until production Supabase configuration and the migration are handled separately.

## Strategy & priorities preview, 2026-09-26

- [Preview](https://marketing-second-brain-beta-4vyav88oy-nexuswork.vercel.app/preview/strategy), deployment `dpl_5d3MhEVGyW7YrSDiDpNkPSgHNzBS`, READY with target Preview and existing protection retained. The current working tree includes Context & reasoning, the five-view Strategy workspace, and matching expandable sidebar links; there was no Git commit, push or production promotion.
- Local and cloud production builds passed, including TypeScript. The dry upload contained 1,463 entries and excluded local environment files, credentials and runtime artifacts. Hosted health returned `status: ok` and `supabaseConfigured: true`. Desktop and 390px phone browser checks opened `/preview/intelligence`, expanded Strategy & priorities, and navigated to the intended strategy tabs without page errors.
- The Strategy SQL migration was uploaded as source but not applied to the hosted database. Sample views work; connected strategy persistence and authenticated business flows remain unverified. No hosted database write, provider action or spend was performed. Final documentation was updated after upload.

## Five-area Workspace organization, 2026-09-20

- [Preview](https://marketing-second-brain-beta-hmk1iuvhr-nexuswork.vercel.app/app/businesses/e12dfd26-bb65-4730-899f-d62a50e250e9/execution), deployment `dpl_FuuxVj2pRoBhWyxki3QWYRLTKZGZ`, READY. Metadata `interfaceRevision=workspace-job-areas-20260920`, `sourceTreeState=working-tree`. Cloud build completed in 35 seconds; types passed.
- Applies the actual ChatGPT Chat/6 Pro recommendation: five recurring user jobs, stable shared design and Agents, local views and truthful next actions. Supersedes the earlier six-step primary navigation. [Decision and evidence](WORKSPACE_ORGANIZATION.md).
- Sixty-two focused checks, scoped lint/types/formatting/docs, local build, disposable desktop/390px/320px interactions, and review fixes verified. Follow-up review was replaced after an agent-thread-limit error; both findings scored resolved, disposition `ship`.
- Ten authenticated hosted HTML checks passed with HTTP 200, expected shell/content and no duplicate rail/numbered navigation: all five areas, open questions, composer, unavailable exact cycle, agent instructions, and prefilled assumption form. Health is ok with Supabase configured. See `.impeccable/review/organization/hosted-verification.json`.
- Upload audit checked 1,422 regular files with no environment files, credentials, local runtime files, reports or review captures included. Final documentation may postdate upload. Vercel protection remains on. No Git commit/push, production promotion, hosted business mutation, model inference, publishing or spending.

## Operational Workspace flow, 2026-09-20

- Preview: https://marketing-second-brain-beta-kg9szyqtq-nexuswork.vercel.app/app/businesses/e12dfd26-bb65-4730-899f-d62a50e250e9/execution
- Deployment `dpl_5NBMzFhKb15ibTYtFsNnZ7HchpcG` is READY, target Preview. Next.js cloud build and TypeScript passed; build output completed in 35 seconds. Metadata: `interfaceRevision: workspace-operational-flow-20260920`, `sourceTreeState: working-tree`. No Git commit, push or production promotion.
- Workspace opens the six-step goal-to-learning flow, using existing saved judgment/execution records, evidence, version reviews and operator interventions. Existing collections, saved work, original header and black logo remain available. [Flow and limits](WORKSPACE_FLOW.md).
- 92 focused tests across nine files, local production build, TypeScript, scoped lint, formatting and documentation checks passed. Disposable browser checks covered start/stop/revise, linked work preparation, version editing/review requests, reloadable run lineage, read-only/missing states and desktop/390px/320px navigation. Fresh finish review: `ship`, no material fixes.
- Seven authenticated hosted read-only page checks passed: default workflow, saved work, unavailable exact run, knowledge browser, agent instructions, legacy Business entry and knowledge management. All returned HTTP 200 with expected shell/content; no knowledge-load errors or duplicate app rail. Evidence: `.impeccable/review/workflow/hosted-verification.json` and `verification.json`.
- Upload inspection: 1,426 entries / 1,416 regular files; environment files, local credentials, reports and visual-test captures excluded. Inspected manifest SHA256 `C2F9674234CEF7F0FE754715CADB48C61F1625CBF24029EDC036854DDA16357D`. Final local documentation records may postdate upload; application source was finalized before deployment.
- Existing Vercel protection remains enabled. Hosted AI account bridge/model activation, inference consent and provider action gates remain separate setup steps. This release performed no real inference, work mutation, paid generation, publishing or ad dispatch.

## ChatGPT and Claude account cards, 2026-09-20

- Preview: https://marketing-second-brain-beta-3vag97d5f-nexuswork.vercel.app/app/businesses/e12dfd26-bb65-4730-899f-d62a50e250e9/channels
- Deployment `dpl_49za5fYS6GTuceWtsRC9TBysY3U7` is READY, target Preview. Cloud build passed in 1m 8s. Hosted health returns `status: ok`, `supabaseConfigured: true`; login returns HTTP 200. Authenticated hosted account flows were not exercised.
- Published the current working tree at the user's request; no commit, production promotion or application permission change. Upload inspection verified 1,420 entries / 1,410 files and excluded environment files, local account secrets and runtime artifacts. Manifest SHA256 `978a6dfb40d8e68432dd5b761a24978ad0fdbcf95bbe3ae687a0c4c06f6d0e13`. All 416 runtime source files remained unchanged after upload.
- ChatGPT and Claude cards are included. The persistent account bridge remains local only; no hosted bridge settings or model/consent activation were added. Preview connections therefore still need hosted service setup. See [AI accounts](AI_ACCOUNTS.md).

## Business brief explorer, 2026-09-19

- Preview: https://marketing-second-brain-beta-7d6c4zdaj-nexuswork.vercel.app/app/businesses/e12dfd26-bb65-4730-899f-d62a50e250e9/brief
- Deployment `dpl_81TuxHC4M5K8scmR2oPmMRpozsoh` is READY. Hosted build and TypeScript passed. Published the preserved working tree to Preview at the user's request; no Git commit, production promotion, or permission change.
- Upload manifest: 1,395 entries; SHA256 `59B5D949002C2AE010AA3B3E39EE08ED7D5F873BB3A0BAA0CA38FE507C52E8BE`. Environment files, local credentials, reports and fixture app excluded. Protection remains enabled.
- Local verification and remaining authenticated data checks: [Brief explorer](BRIEF_EXPLORER.md).

## Channel saving, 2026-09-19

- Preview: https://marketing-second-brain-beta-1km2gk8of-nexuswork.vercel.app/app/businesses/e12dfd26-bb65-4730-899f-d62a50e250e9/channels
- Deployment: `dpl_5NRjLhpjULgJAESX795V1CSKiLNr`, READY, preview, no aliases. Preserved working tree based on `c6e76ed`; no commit or push.
- Owner explicitly approved storing the existing database secret as server-only `SUPABASE_SERVICE_ROLE_KEY` in Vercel Preview and redeploying. Stored as Secret; no credential written to source, reports or local environment files. AI and paid-ad flags verified false.
- Intermediate deployment `dpl_GQ16ZsFsCe5n5362NWDuyN5xPcgM` exposed missing runtime enumeration of compiled `NEXT_PUBLIC_APP_URL`. Corrected `lib/validation/env.server.ts` to merge `getPublicEnv()` with runtime secrets and added two regression tests.
- Twenty focused tests, TypeScript, scoped ESLint, formatting and local/cloud production builds pass. Hosted setup save survived reload. Content preparation is visible in Execution. Read-only database verification confirms two draft records at revision 1, zero attempts and zero spending authority.
- Upload manifest: 1,386 entries; SHA256 `32F7AAFB2ECA9C0C476E79BF6CF9CFF9F302E7B475B0FB03E76D0FB238325C37`. Private files excluded.
- Evidence: saving verification (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/nexas-session/channels-saving-verification.json`). No platform connection, publication, paid generation, ad launch or session execution occurred.

## Channel portals, 2026-09-17

- Preview: https://marketing-second-brain-beta-ouwoc4d6h-nexuswork.vercel.app/app/businesses/e12dfd26-bb65-4730-899f-d62a50e250e9/channels
- Deployment: `dpl_3RrGotEZV3H3oQJ7ytUy1ECnVLU8`, READY, preview target, no aliases. Metadata: `interfaceRevision: channel-portals-20260917`, `sourceTreeState: working-tree`; base remains `c6e76ed` with preserved uncommitted changes.
- Eight channel portals, dated official setup references, operator-reported checklist forms and draft preparation integrated with existing Execution. No social account, token, external app, campaign, platform connection or automation run was created.
- 34 focused tests, TypeScript, scoped lint, documentation validation and local/cloud builds pass. Local authenticated checks cover all eight portals at 390px, the hub at 390px, TikTok at 320px, desktop appearance and no browser errors. Hosted owner sign-in, hub, TikTok/Google Ads pages, missing-credential save guard and health pass. One browser wait expired while the target heading was already visible; fresh page inspection confirmed the loaded portal without a code change.
- Upload inspection: 1,385 entries, 1,376 regular files. Local credentials, environment files, reports, runtime output and design originals excluded. Empty directory entries carry no uploaded content. Manifest SHA-256 `34649a19b2e65f9835ee2b93f025b70a71f2c9ea1e24faf654bcd24fe6609ce0`. All 396 app/components/lib/public files remained unchanged after upload.
- Health reports `supabaseConfigured: true`, which confirms public configuration only. The private server credential needed by Execution writes remains missing; save/draft controls visibly explain this and are disabled. Supabase CLI auth returned Unauthorized; dashboard sign-in is pending the owner. No server credential was captured or configured. Existing Auth callbacks, AI/paid flags, database data/schema, worker configuration and production aliases are unchanged. Temporary preview-share token omitted.

Next action: owner signs in to Supabase so the server-only preview setting can be configured and actual save/reload verified. See [Channels scope and verification](CHANNELS.md).

## Connected fingerprint and cabinet, 2026-09-17

- Preview: https://marketing-second-brain-beta-27pix3d9r-nexuswork.vercel.app/app/businesses/e12dfd26-bb65-4730-899f-d62a50e250e9/brief
- Deployment: `dpl_FUK4i6PwWYccZ8DbA5kPerpfGGKM`, READY, preview target, no production aliases. Metadata: `interfaceRevision: fingerprint-cabinet-connected-20260917`, `sourceTreeState: working-tree`, base `c6e76ed` with preserved uncommitted work.
- The authenticated Overview uses the original fingerprint with real evidence counts. Business reuses the original Blender cabinet with 29 saved records, labelled fact/hypothesis/question/instruction status, filters, search, full details, and source inspection. No new business data or incoming-claim promotion.
- TypeScript, scoped lint, local/cloud builds, and documentation validation pass. Local browser verification covered direct drawer/card selection, search, evidence, narrow-screen fit, phone deferred loading/expansion, reduced-motion navigation, and a deliberately blocked-model poster fallback. Hosted owner sign-in, fingerprint counts/highlight/filter link, cabinet rendering/section navigation, focused record detail, and health check pass. No application errors were observed; the installed 3D renderer emits a nonblocking upstream Clock deprecation warning. See [connected design](CONNECTED_DESIGN.md) and `reports/operator-ui/nexas-session/connected-design-verification.json`.
- Upload inspection verified 1,373 entries and excluded local credentials, environment files, runtime outputs, design originals, and reports. Manifest SHA-256: `76cb911b6eb1baf0e8d5aff86bd379177c15ec392cad86cd1a0234ab99120609`. All 387 uploaded files under app/components/lib/public were unchanged after upload.
- Health reports `supabaseConfigured: true`. Existing password sign-in works; Supabase email Site URL/callback settings remain on the previous connected preview. No auth settings, database schema/data, provider permissions, worker configuration, or paid activity changed. The first marketing session remains a draft. Temporary preview-share token omitted from repository records.

Next tester action: select a fingerprint legend entry on Overview, then open a drawer and inspect one of its records in Business.

## Real Nexas Work owner workspace, 2026-09-16

- Workspace: https://marketing-second-brain-beta-9wdxmnwh5-nexuswork.vercel.app/app/businesses/e12dfd26-bb65-4730-899f-d62a50e250e9/execution
- Deployment: `dpl_3zfckyJuZc1tfj5QpVcbG3oX7Dx3`, READY, preview target, no production aliases. Metadata: `interfaceRevision: nexas-owner-workspace-final-20260916`, `sourceTreeState: working-tree`, base `c6e76ed` with uncommitted edits.
- The confirmed owner is signed in. A real workspace and business profile are saved in the existing Second Brain database: eight facts, three hypotheses, ten unknowns, eight directives, and one draft first-session brief. No inference policy/run or creative job exists for the business.
- Fixed the old `/dashboard` landing page and review timestamp parsing. Nine focused tests, scoped lint, and local/cloud production builds pass. Actual hosted sign-in, persisted business data, and the corrected Business reader are verified. Health reports `supabaseConfigured: true`.
- The Site URL points to this deployment. Its exact callback and the two earlier exact preview callbacks are allowed; no wildcard is configured. Protection and disabled AI/advertising runtime flags remain unchanged. No provider/service-role credentials, worker activation, or spending permission was added.
- Upload inspection verified 1,370 entries with no environment files, local credentials, runtime outputs, or verification artifacts. No commit or push was performed. See [first-session status](NEXAS_FIRST_SESSION.md).

## Connected Nexas setup preview, 2026-09-15

- Preview: https://marketing-second-brain-beta-eny56bglw-nexuswork.vercel.app/signup
- Deployment: `dpl_GshS5SHkXBFJe4v6M9Fu2NV7zqZa`, READY, preview target. Production aliases and deployment protection are unchanged.
- Uses the repository-linked, restored `Marketing Second Brain` Supabase project (`izrpnbtvucviexrnezco`). All 28 migrations are applied. Hosted transactional import and access checks pass with all fixtures rolled back; no real account or business was fabricated.
- Preview configuration contains the database URL and its publishable key. AI judgment and paid-ad runtime flags are explicitly false. No service-role credential, worker registration, provider key, or paid policy was configured.
- `next.config.ts` uses Vercel's exact deployment address as the application URL when no explicit address is supplied. The Supabase Site URL and sole callback URL match this deployment. Local/cloud builds and TypeScript pass. The health endpoint reports `supabaseConfigured: true`; the signup page was opened and verified in Chrome.
- The inspected upload contains 1,370 entries and excludes environment files, local credentials, runtime outputs, and verification reports. Source remains the uncommitted working tree on `c6e76ed`; metadata records `interfaceRevision: nexas-session-connected-20260915` and the inspected manifest hash.
- A temporary share link was opened for account creation. Verification also used Vercel CLI's automatic deployment-protection bypass, which created its own project-scoped bypass token. Tokens are excluded from these records.

Account creation, real profile import, authenticated application checks, and the first budgeted marketing run remain pending. See [first-session status](NEXAS_FIRST_SESSION.md) and hosted evidence (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/nexas-session/hosted-setup.json`).

## Current empty-workspace preview, 2026-09-15

- Preview: https://marketing-second-brain-beta-8217mhmf5-nexuswork.vercel.app/workspace/execution
- Deployment: `dpl_3MaEaNJwx3QX8nfywUMtSXfyPH2T`, READY, preview target, no production aliases changed. The user requested removing all fake information from Operator Desk.
- Replaced every public fixture page with an empty workspace using the existing navigation and layout. Removed sample businesses, figures, campaigns, assets, source records, diagnoses, activity and identity. Missing metrics say **Not available**. Legacy `/demo/fieldwork/*` links redirect to `/workspace/*`; old query parameters and saved browser fixtures cannot restore sample content. Existing local notes were not erased.
- Source: working tree on `c6e76ed6ca12e308fe1cfa4f70bff998fc6d5f7d`, `gitDirty: 1`, `interfaceRevision: empty-workspace-20260915`; manifest SHA-256 `8c5fe7f7f43abf717e732aaf6e743b7850097f43f5989c9f5df0265053e3a032`. All 766 deployed runtime files were rechecked unchanged after upload. No commit or push.
- Local production build, TypeScript, lint, formatting and seven browser checks passed. Cloud build passed in 50 seconds. Seven hosted checks passed initially; the eighth selected a duplicate notice inside the closed account menu. Scoping that check to the main page corrected the test, and it passed on recheck without an application change or redeployment. All eight hosted checks are now verified. Desktop/phone screenshots were inspected; no sample content, overflow, page errors or console errors were found.
- Health: `supabaseConfigured: false`. The preview accurately states that account connection is unavailable. Authenticated business routes remain in the application, but no business account, database, worker or paid provider was configured by this update.
- Evidence: [empty workspace implementation](EMPTY_WORKSPACE.md), `reports/operator-ui/empty-workspace/verification.json`, local and hosted screenshots, and the initial/recheck logs. Deployment protection is unchanged; the user received a new temporary 23-hour share link, whose token is omitted here.

Next tester action: browse Overview, Business, Brain, Execution, Activity and Settings. These pages should remain empty until real business data is connected.

## Earlier creative/pilot preview, 2026-09-15

- Preview: https://marketing-second-brain-beta-5ytgzgrp8-nexuswork.vercel.app/demo/fieldwork/execution
- Deployment: `dpl_6UkME55LgVDenGrar3hgdqEYiwHF`, READY, preview target (`target: null`), no production aliases assigned. This updates the protected preview workflow; the older stable beta address is unchanged.
- Source: tested working tree on `c6e76ed6ca12e308fe1cfa4f70bff998fc6d5f7d`, `gitDirty: 1`, `sourceTreeState: working-tree`, `interfaceRevision: fixed-creative-pilot-20260915`. Source manifest SHA-256: `20daed2c4a4ffbfda084c2b9c5bdbf2fb30ecae842dfb101fbd991b5baff09c7`. No Git commit or push was performed.
- Includes the current judgment/Execution source, fixed OpenAI Images/SVG/Remotion controls, private version/review paths and scoped outcome-import interface. The Nexas pilot remains server-configured, not injected into the fictional Fieldwork demo.
- Cloud production build and TypeScript passed in 60 seconds. All **20 hosted browser checks passed in 52.0 seconds**, including the complete synthetic work/review/result loop, four layout widths, storage failures, routes/assets, fixed engine allowlist and disabled demo production/import actions. Desktop and phone screenshots were inspected with no clipping or horizontal overflow. No page/console errors or failed same-origin responses were recorded during these checks.
- Health: `supabaseConfigured: false`. No database migration, live provider call, worker registration, account configuration or spending activation occurred. This verifies the hosted demo UI, not business authentication or live creative production.
- Protection remains enabled. A temporary 23-hour share link was opened for the user; its token is omitted from documentation. `.vercelignore` now excludes `.creative-runtime/`; dry-run inspection verified 1,345 files and no local credentials, report contents or runtime files in the upload. Empty directory entries are not uploaded file contents.
- Evidence: `reports/creative-pilot/hosted/verification.json`, `browser-checks.txt` and four screenshots. Full local-only test output and source manifest remain under `.operator-ui/hosted-creative/` and `.operator-ui/creative-source-manifest.json`.

Next tester action: Queue → Compare two offer messages → Assets / variants shows the three creative choices; Results contains the outcome-import panel. Demo production stays disabled until an authenticated business and approved runtime configuration are provided. Setup limits remain in [creative runtime](../creative/RUNTIME.md).

## Earlier simplified-creation preview, 2026-09-10

- Preview: https://marketing-second-brain-beta-6172izrng-nexuswork.vercel.app/demo/fieldwork/execution?view=results&lane=organic
- Deployment: `dpl_Bp55UNx2S8TcjMUD7ekSvdKZUb5R`, READY, preview target (`target: null`), no production aliases assigned.
- Source: working tree on base `375125b`, `gitDirty: 1`, `sourceTreeState: working-tree`, `interfaceRevision: execution-new-thread-20260910`. Interface refinements remain uncommitted and have not been pushed to main.
- Behavior: New thread replaces the ten-option Work type menu and opens the existing composer with focus and lane/app context. Results and Reviews omit top-level creation controls; legacy draft import is in Queue. No domain, database or live-provider capability changes.
- Verification: all 17 local browser tests passed; the five affected checks passed again after moving legacy import to Queue. All 18 hosted checks passed in 54.4 seconds, covering the original workflow, four widths, new entry-point focus, context, save/reload behavior, storage failures, routes and assets. TypeScript, lint, formatting, documentation validation, local build and final cloud build passed. Cloud build took 31 seconds.
- Health: `supabaseConfigured: false`. Preview protection remains enabled; the user received a 23-hour share link, with its token omitted here. Evidence: `.operator-ui/hosted-simplify/`, `.operator-ui/simplify-build.log`, `.operator-ui/simplify-upload.json`.

Next tester action: inspect Results, then open Queue and select New thread. Choose an optional template or enter your own brief. Opening the composer alone does not save a record.

## Earlier app-filter preview, 2026-09-10

- Preview: https://marketing-second-brain-beta-pejcp6u8q-nexuswork.vercel.app/demo/fieldwork/execution
- Deployment: `dpl_EGUNuhQwpNR1HPnvdS7XhksQwQMr`, READY, preview target (`target: null`), no production aliases assigned.
- Source: current working tree on base `375125b`, with `gitDirty: 1`, `sourceTreeState: working-tree` and `interfaceRevision: execution-app-filter-20260910`. New interface/filter changes remain uncommitted and have not been pushed to main.
- Build: Next.js 16.3.1; local and cloud production build/TypeScript passed. Cloud build reported 30 seconds; deployment building-to-ready approximately 42 seconds.
- Verification: 36 targeted execution unit/service tests, lint and formatting passed. All 16 hosted browser checks passed in 47.4 seconds, including the full original workflow, all thread checks, cross-view app filtering and mobile Results. The corrected navigation tests wait for the selected view to render before proceeding. No console/page errors were recorded.
- Health: `supabaseConfigured: false`. App filtering only reads the current plan and asset destinations. Existing database and live-provider gates remain unchanged.
- Access: protected preview with a 23-hour share link supplied to the user; token omitted here. Raw evidence is under `.operator-ui/hosted-app-filter/`; local upload/build logs are `.operator-ui/app-filter-upload.json` and `.operator-ui/app-filter-build.log`.

Use Filter by app beside the Execution views; the selected app remains active within Organic / Paid media across navigation, details and reloads. Clear app filter restores all apps.

## Earlier Organic / Paid media thread preview, 2026-09-10

- Preview: https://marketing-second-brain-beta-grqdzbtdq-nexuswork.vercel.app/demo/fieldwork/execution
- Deployment: `dpl_HjmJiJBGRzkRyhWWhZ1kvJisJU7t`, READY, preview target (API `target: null`), no production aliases assigned.
- Source: verified working tree on base `375125b9691ed24a014e638e6fae6c5ef723b806`, including the new thread interface. Metadata explicitly records `gitDirty: 1`, `sourceTreeState: working-tree` and `interfaceRevision: execution-threads-20260910`. These newer interface changes have not been committed or pushed to main.
- Cloud production build including TypeScript passed in 33 seconds; deployment building-to-ready approximately 60 seconds.
- All 14 hosted browser tests passed in 45 seconds, including all 13 local Execution checks plus hosted health, routes, redirects and the cabinet asset. The health endpoint confirms `supabaseConfigured: false`. No console/page errors were recorded.
- Protection remains enabled; the user received a 23-hour share link. Its token is not stored in repository documentation.

The [thread interface](EXECUTION_THREADS.md) adds Organic / Paid media lanes, expandable algorithm/agent/reviewer/connector steps, intended app selection, draft assets, statistics and attribution limits, linked reviews/results/learning, and explicit progressive-text demo replay. Existing real execution and database gates remain unchanged.

Local raw evidence: `.operator-ui/hosted-threads/report.json`, four-width screenshots in the same directory, `.operator-ui/thread-source-manifest.json` and `.operator-ui/thread-preview-upload.json`. Upload inspection included the new source files and excluded local credentials and runtime artifacts. Application source was unchanged after deployment; subsequent edits only recorded deployment evidence.

## Earlier Execution preview, 2026-09-10

- Exact preview: https://marketing-second-brain-beta-hl6abhie6-nexuswork.vercel.app
- Deployment: `dpl_5q1tk6zngLQm7jFQvkqVLBUGZz9Y`, `READY`, preview target (API `target: null`), no production aliases assigned.
- Source: `375125b9691ed24a014e638e6fae6c5ef723b806`, verified identical to GitHub main before deployment. Vercel records the local branch name `feat/operator-experience-v1` and the same source commit.
- Project/team: `marketing-second-brain-beta` / `nexuswork`.
- Runtime/build: Next.js 16.3.1 on Node.js 24, cloud production build including TypeScript passed; build output reported 38 seconds, deployment building-to-ready approximately 62 seconds.
- Access: deployment protection is enabled. The user received a temporary share link valid for 23 hours; the access token is intentionally omitted from repository documentation. After expiry, use Vercel authentication or generate another share link.

The preview includes Overview, the Business cabinet, Brain, Activity, and the complete synthetic Execution workspace. The prior stable beta URL below still refers to the earlier published beta. This preview does not promote it or change its aliases.

Verification: all ten hosted Playwright checks passed in 42 seconds. They cover the complete version/review/simulated execution/result/candidate learning/Brain/Activity/next recommendation loop, browser persistence, unavailable and corrupt storage, keyboard focus, immutable history, legacy draft import, nine primary demo routes, compatibility redirects, health and the cabinet GLB. Execution queue/campaign/study/review/result/detail/Brain layouts passed at 1440, 1067, 768 and 390 pixels, with no major horizontal overflow or recorded console/page errors. Desktop and phone queue screenshots were visually inspected.

Tests reused `tests/browser/execution.spec.ts` in an ignored, exact-origin hosted harness. The existing localhost-only test configuration was unchanged. Local raw evidence, screenshots and `report.json` are under `.operator-ui/hosted-preview/`. Preview upload inspection excluded local credentials, runtime artifacts and design originals while retaining public app assets.

The preview environment has no configured environment variables, and `/api/health` returned `supabaseConfigured: false`. All test writes were synthetic browser storage. Database migration/runtime verification, authenticated persistence, live providers and real spending retain their existing release gates.

Next tester action: open Execution, inspect “Check five price surfaces,” and try editing a new version through its separate reviews and simulated result. Changes belong to that browser, not a shared account database.

## Earlier beta, 2026-09-06

Published and verified on 2026-09-06.

- Public beta: https://marketing-second-brain-beta.vercel.app
- Exact deployment: https://marketing-second-brain-beta-4kpj24bfl-nexuswork.vercel.app
- Deployment ID: `dpl_8WNCY1smf3cuu57XTVZQw6Qhgan3`, status `READY`.
- Dedicated Vercel project: `marketing-second-brain-beta`, team `nexuswork`.
- Source: the current `feat/operator-experience-v1` working tree, including uncommitted interface changes, based on `0e86d996f05b7aa7cc6dbd1efe897a8655c5469e`. Uploaded directly through Vercel CLI; no Git push or merge was required.

## Scope

The beta includes the current Overview, Business cabinet/editor, Brain canvas, and all ten demo routes. The root URL redirects to `/demo/fieldwork`. It uses the existing synthetic Fieldwork business; drafts and review notes stay in each browser. Database credentials and live services were not configured. The hosted health response confirms `supabaseConfigured: false`.

Vercel assigned this new project's first deployment to its `production` target despite an explicit `--target preview`. That target belongs only to this dedicated beta project; no existing application's deployment or protection settings were changed.

## Deployment files

- `vercel.json`: Next.js build settings and the root redirect to the demo.
- `.vercelignore`: excludes credentials, local tooling, build output, design originals, and development reports. The upload inspection confirmed `.env.local`, `.mcp.json`, and `.operator-ui` contents were excluded. Public fonts and the cabinet GLB were included.
- `.vercel/project.json`: ignored local link to the beta project. Vercel link refreshed local environment files; the existing `.env.local` and `.gitignore` were restored immediately.

## Verification

Local and cloud builds passed, including TypeScript. All four Brain graph unit checks passed. Hosted browser verification passed all ten demo routes, the root redirect, health response, cabinet asset, Offers navigation, browser-local record creation and persistence after reload, Brain canvas initialization, zoom/Fit, and Graph/List search. Overview, Business, and Brain had no horizontal overflow at 1440px and 390px. No page errors, console errors, or failed same-origin responses occurred.

Evidence: `reports/operator-ui/beta-deployment-check.json` and `beta-{overview,business,brain}-{1440,390}.png`. An initial browser script used the wrong case-sensitive section label; the corrected script passed without an application change.

Next tester check: open the beta on a real phone, browse Business records, save a draft, and find it in Brain. Live account and database integration remain separate work.

## Business-only explorer correction, 2026-09-19

Preview https://marketing-second-brain-beta-3d942y1xv-nexuswork.vercel.app (`dpl_DVzpfz7rMMgXL6jpnMBSonTHqNHX`) is READY. Explorer navigation now belongs only to the connected Business tab; all other areas retain the original shared app layout. Local and hosted builds, TypeScript, scoped lint, isolated desktop/phone checks, and hosted health passed. Direct working-tree preview deployment with explicit team scope; no Git push, production promotion, data mutation, or protection change. Authenticated hosted layout was not browser-tested in this correction pass.

## Unified workspace preview, 2026-09-20

Preview: https://marketing-second-brain-beta-1l8thbm7f-nexuswork.vercel.app
Deployment: `dpl_8Fdp1pQUkgvvf4UP2hQJz9m1gQ2b`, READY, preview target, team nexuswork.

Business, Brain and Execution now share one Workspace following the selected Agent AI Knowledge Base composition. Existing work actions and governance remain. This supersedes the Business-only explorer boundary for those three areas at the user's explicit request.

Verification: local and cloud production builds, TypeScript, scoped lint and 40 focused unit checks passed. Desktop and phone fixture checks cover search, collection navigation, record details/focus, exact agent-run evidence, work deep links and compact selected work. The finishing review returned ship for its resolved mobile Work density finding. Authenticated hosted reads using the previously authorized test account passed for the resource browser, Research agent instructions, legacy Business redirect, Work and knowledge management. Health returned ok with Supabase configured. These checks made no business-record writes or model/provider calls.

Direct working-tree upload through Vercel CLI. No Git push/merge or production promotion. Vercel protection remains enabled; an anonymous visit redirects to Vercel sign-in before app authentication. No credentials are stored in this note.

Design and boundaries: [Unified workspace](UNIFIED_WORKSPACE.md). Next user check: open Nexas Work, search one resource, inspect an agent, then use Work to open a saved record.

## Shared header and logo correction, 2026-09-20

Preview: https://marketing-second-brain-beta-e5iht3p31-nexuswork.vercel.app
Deployment: `dpl_8ifKfa1F4P1chCfJ4ydaguHdVj3C`, READY, preview target, team nexuswork.

The resource browser now sits below the incumbent Operator Desk top navigation with its original black logo. The separate icon rail was removed. Work retains the Workspace active item. Desktop and phone browser checks confirm consistent identity, mobile menu behavior, no document overflow at 320/390/1024/wide sizes, and a stable header during resource scrolling. TypeScript, scoped lint, cloud build and both layout detector checks pass. The fresh finishing review returned ship for this scoped correction.

Authenticated hosted reads passed for the resource browser, agent, legacy brief redirect, Work and knowledge management. Each content page contains the shared main navigation and original brand symbol; the duplicate rail is absent. No business data, model/provider activity, permissions, or production aliases changed. Vercel sign-in protection remains enabled. Source was directly uploaded from the working tree; no Git push or merge is claimed.


## Research and Strategy beta release, 2026-09-29

- Production beta: https://marketing-second-brain-beta.vercel.app, deployment `dpl_Bvs7qak9sRBYrtvWNCF3Z788pLFB` (READY). Vercel protection remains enabled.
- Application source: GitHub `main` commit `4d2c3813e4313bfb863f66bcd99a23e596f25b3b`, deployed from a clean worktree to the `nexuswork/marketing-second-brain-beta` project. The build passed compilation and TypeScript. The deployment was verified at its exact URL, then promoted to the beta alias.
- Live verification: the beta alias resolves to that deployment; `/api/health` returns `status: ok`; `/preview/research` and all five Research tab URLs return HTTP 200. The served Research page carries the expected deployment ID.
- The health response reports `supabaseConfigured: false`. The Strategy migration was not applied. Sample views are available, while connected saving and authenticated business flows remain unverified until hosted Supabase is configured and the migration is applied.
