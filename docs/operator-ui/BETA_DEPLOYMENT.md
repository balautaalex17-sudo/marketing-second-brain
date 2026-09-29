# Second Brain beta deployment

## Research and Strategy beta release, 2026-09-29

- Production beta: https://marketing-second-brain-beta.vercel.app, deployment `dpl_Bvs7qak9sRBYrtvWNCF3Z788pLFB` (READY). Vercel protection remains enabled.
- Application source: GitHub `main` commit `4d2c3813e4313bfb863f66bcd99a23e596f25b3b`, deployed from a clean worktree to the `nexuswork/marketing-second-brain-beta` project. The build passed compilation and TypeScript. The deployment was verified at its exact URL, then promoted to the beta alias.
- Live verification: the beta alias resolves to that deployment; `/api/health` returns `status: ok`; `/preview/research` and all five Research tab URLs return HTTP 200. The served Research page carries the expected deployment ID.
- The health response reports `supabaseConfigured: false`. The Strategy migration was not applied. Sample views are available, while connected saving and authenticated business flows remain unverified until hosted Supabase is configured and the migration is applied.

## Current simplified-creation preview, 2026-09-10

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
