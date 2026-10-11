# Nexas Work workspace and first session

Status: 16 September 2026. The confirmed owner is signed in, the real Nexas Work workspace and reviewed profile are saved, and the corrected connected preview is READY. The first-session brief is a saved draft; no real AI marketing run has started.

## Business information

The private import file is [nexas-work-workspace.json](../../data/business-pilots/nexas-work-workspace.json). It contains eight sourced facts, three explicitly untested audience/offer hypotheses, ten open questions, eight owner constraints/preferences, and the first session question. Source inspection pins Nexas Work revision `776bb6d0e8b0b63723d7f496f6d0e67108a8782a`. Owner confirmation establishes no paywall; it does not establish zero customers or revenue. Historical prices, modeled costs, launch dates, and projections are excluded from current facts.

The first session compares individual writing feedback, classroom value, and Learn. The earlier writing-pack proposal remains a candidate, not a predetermined model selection. The session follows the [published process map](https://second-brain-graph-delta.vercel.app/#0): evidence, diagnosis and alternatives, review, execution, measurement, then learning. The graph was retrieved successfully through the Vercel connector. It describes the system and does not execute a session itself.

## Connected application behavior

- An authenticated workspace owner/admin opens `/app/businesses/import`, uploads and reviews the profile, then saves it. Business data is not included in a public page or shared seed.
- `import_business_profile` saves one new business, source lineage, facts, hypotheses, unknowns, directives, and a `FIRST_MARKETING_SESSION` draft in the existing `decision_records` table. Its return points to the real Execution page. A retry returns the same business and session; changed content or an occupied business slug is rejected instead of overwriting existing work.
- The existing Business and Brain readers load those records. Business evidence shows the source, original link where available, source date, and statement limitation. Already-promoted import candidates are omitted from the Business fact-promotion list.
- Execution displays the saved brief and prefills the existing model-led judgment question. Saving the brief does not create a judgment run, provider policy, spend allowance, work approval, campaign, or result. The current durable judgment/Execution flow handles later analysis and work.
- Activity records the actual profile import and session brief. Questions and hypotheses no longer offer a candidate-confirmation form that targets the wrong record type. Signed-in users returning to the empty public workspace are routed into their authenticated app.

## Storage and authority

Migration `20260915150123_business_profile_session.sql` adds an explicit owner-reviewed manual intake path. Its public wrapper is an invoker function; the narrow private writer validates authenticated tenant management, creates only a new business, builds canonical ingestion/source/candidate/evidence lineage, and calls the unchanged fact-promotion authority function. Direct fact/staging writes remain denied to ordinary clients. It does not widen access to another business or promote knowledge globally.

Manual statements receive `urn:second-brain:source:<source UUID>` identities. The original locator is retained in provenance. Three existing ingestion locator checks accept these identities only for `OWNER_PROFILE`; website RPCs still require HTTPS. `fetched_at` stays null and metadata explicitly records that no network fetch occurred. Each claim has its own source locator within the imported source, preserving the existing candidate deduplication rule. Source/evidence review expires after 30 days; this dated profile must be reverified before later consequential use.

## Verification

- Production build, TypeScript, and scoped ESLint checks pass.
- The relevant creative/pilot and product-fact confirmation suite passes 63 tests, with one opt-in test skipped. This includes three profile contract tests covering source identity, hypothesis separation, and rejection of result/spend fields.
- All 28 migrations apply to a new disposable PostgreSQL database. Twenty existing judgment/authority checks and six profile checks pass, covering canonical persistence, retries, changed imports, anonymous/viewer/foreign-tenant rejection, rollback on missing sources, and source preservation. No AI run or policy is created for the imported business. The database was stopped afterward. See [database verification](../../reports/ai-judgment/database-verification.json).
- Actual form/session/review components pass desktop (1440px) and phone (390px) checks: profile preview, invalid-file rejection, error recovery, no false unknown-confirmation control, map link, no sample-business text, and no horizontal overflow or browser errors. This uses a disposable component transport, not hosted Auth or a production API. See component verification (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/nexas-session/component-verification.json`).

Initial database checks exposed missing integration with canonical staging, required source-plan fields, claim locator collisions, and a local SQL variable qualification error. These were corrected; the final disposable check passes. The standalone browser harness needed the environment normally supplied by Next.js; its corrected run passes. These are implementation/test defects, not evidence about Nexas Work business performance.

## Hosted connection and remaining activation

The owner initially approved creating a separate `second-brain` Supabase project in `balautaalex17-sudo's Org` at the quoted $0/month and initializing the app tables. Both attempts were rejected by that account's active-free-project limit. On the later "continue" instruction, the connected account changed to `balautaalex09-ai's Org`. It exposed `Marketing Second Brain` (`izrpnbtvucviexrnezco`), already referenced by this repository's MCP configuration and August 31 hosted-verification report. Reusing this app's existing database avoids creating a duplicate. Its existing Free-plan project was resumed and verified `ACTIVE_HEALTHY`; no upgrade or new project was needed.

The restored database contained 22 migrations and zero Auth users, tenants, or businesses. The six missing migrations were applied in source order. Hosted verification confirms 28 migrations, RLS on every public table, and denial of anonymous profile imports. A single `BEGIN`/`ROLLBACK` check exercised the real hosted owner RPC, eight facts, three hypotheses, ten unknowns, draft-only decision, identical retry, changed-profile rejection, and outsider write/read denial. Its synthetic users and businesses were completely rolled back. See hosted setup evidence (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/nexas-session/hosted-setup.json`). Supabase's advisor reports two intentional deny-all informational findings and 67 authenticated security-definer warnings for the existing governed RPC surfaces; the new profile API uses an invoker wrapper and private actor-scoped writer. These warnings are retained, not presented as a clean advisor result.

Connected preview: https://marketing-second-brain-beta-eny56bglw-nexuswork.vercel.app/signup, deployment `dpl_GshS5SHkXBFJe4v6M9Fu2NV7zqZa`, READY. Local/cloud production builds and TypeScript pass, health reports `supabaseConfigured: true`, and the actual signup form renders in the browser. The Supabase Site URL and single allowed `/auth/callback` point to this exact deployment. No wildcard callback or production alias was added. Preview settings contain the database URL, a publishable key, and explicit false AI/advertising runtime flags. Private service credentials and workers remain unconfigured. A temporary 23-hour preview share link was opened for the owner; its token is not recorded here.

The requested `sava-pass-staging` project (`eetuijxhkpaqggegppek`) is already paused and therefore does not consume an active-project slot. Its permanent deletion was prepared in the dashboard, but exact-project confirmation remains unanswered. It has not been deleted.

## Real owner workspace, 16 September 2026

The email-confirmed owner signed in successfully. The actual onboarding form created workspace `nexas-work`. Its reviewed profile was saved with the owner's normal authenticated session through `import_business_profile`, not a service-role or impersonated SQL write. Browser file upload was blocked by the extension's file-URL permission, so the same authorized RPC was called through the application SDK. It created business `e12dfd26-bb65-4730-899f-d62a50e250e9` and draft session `b7ec77bf-3a6f-420a-a6b6-513c5c2b5e2a` without a duplicate or fabricated account.

The owner-visible database confirms eight facts, three hypotheses, ten unknowns, eight directives, one draft decision with no selected action, zero AI judgment runs/policies, and zero creative jobs. The dated source profile and its limitations remain intact. Revenue, paid customer counts, operating costs, and contribution profit remain unknown.

Real page verification exposed a review-reader defect: PostgreSQL returned valid timestamps ending in `+00:00`, while the validator accepted only `Z`. The reader now accepts explicit timezone offsets, with regression cases for UTC and a nonzero offset. Nine focused service/queue tests, scoped lint, and local/cloud builds pass. The obsolete `/dashboard` page now redirects to `/app`; actual browser sign-in reaches the business list. Business evidence and overview counts render from saved data.

Current workspace: https://marketing-second-brain-beta-9wdxmnwh5-nexuswork.vercel.app/app/businesses/e12dfd26-bb65-4730-899f-d62a50e250e9/execution. Deployment `dpl_3zfckyJuZc1tfj5QpVcbG3oX7Dx3` is READY, preview target, with no production aliases changed. The Supabase Site URL uses this deployment and its exact callback is allowed alongside the two earlier exact preview callbacks. No wildcard was added. Health reports `supabaseConfigured: true`.

Next: record the approved total AI inference budget, provider consent, current model route, and worker configuration before running the bounded session. Those inputs remain absent; no provider key, worker registration, or inference policy has been enabled. The saved brief and the rolled-back verification fixture are not completed AI sessions.

Final browser verification also confirms that Brain omits fact-confirmation prompts for evidence already used by active facts. Its error state now uses a readable message rather than exposing validation internals. The final Execution page was visually inspected and left open with the owner signed in; the saved question is present and the AI action remains disabled. Activity displays the actual import and saved brief. See owner workspace receipt (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/nexas-session/owner-workspace-verification.json`).

This follow-up changes the login landing page at `app/(protected)/dashboard/page.tsx`, [the review reader](../../lib/product-brain/confirmation-service.ts), the Brain page at `app/(protected)/app/businesses/[businessId]/memory/page.tsx`, and [timestamp regression tests](../../tests/unit/product-brain-confirmation-service.test.ts). It adds no database migration.
