# Business brief explorer

Corrected preview published: https://marketing-second-brain-beta-3d942y1xv-nexuswork.vercel.app (`dpl_DVzpfz7rMMgXL6jpnMBSonTHqNHX`, READY). Hosted build and health check passed with Supabase configured. Existing deployment protection remains enabled; no production promotion.

Scope corrected on 2026-09-19 after user clarification: the explorer now lives only inside the connected **Business** tab (`/brief`). The original Operator Desk top navigation and account controls remain on every page. Overview, Brain, Channels, Execution, Activity, Settings, demo and unconnected pages use their original layout. The explorer sidebar contains only business selection and brief record views. Ctrl/Cmd+K belongs to record search on the brief and page search elsewhere.

Scope correction verification: TypeScript, scoped ESLint and production build passed. An isolated local fixture using the actual shell and brief components verified navigation out of Business to all six neighboring areas without an explorer, one main landmark, desktop appearance, phone drawer/filter/detail behavior at 390px, and no horizontal or outer-page vertical overflow. No live record writes were involved.

Published on request after implementation: preview `dpl_81TuxHC4M5K8scmR2oPmMRpozsoh`, READY, https://marketing-second-brain-beta-7d6c4zdaj-nexuswork.vercel.app . Hosted build and TypeScript passed. No production promotion. The original verification limits below describe the implementation pass; authenticated review/confirmation persistence remains unverified.

Implemented locally on 2026-09-19. Replaces the connected business shell and the brief's cabinet/review stacks with one sidebar, record list, and optional detail pane. Existing business routes remain accessible. No deployment, database mutation, or permission change was made.

## Behavior and ownership

- `components/operator/explorer-shell.tsx`: 232px record-view sidebar, business switcher and native mobile drawer, nested inside the original app main only on `/brief`. App-wide navigation remains in `workspace-shell.tsx`.
- `components/operator/business/business-brief.tsx`: scoped search, saved views, filters, sorting, exact candidate/evidence links, preview and focused detail, browser history, keyboard focus, business-scoped scroll restoration.
- `brief-record-list.tsx` and `brief-record-detail.tsx`: 46px rows, readable structured values, source links, warnings, contextual actions and collapsed metadata. Narrow layouts use a dedicated detail screen.
- `app/explorer.css`: scoped styles for the connected explorer. The brief route includes loading rows and a retryable error boundary.
- `lib/operator/brief-explorer.ts`: stable-ID deduplication and overlapping views; instructions stay distinct from facts. No invented dates, file sizes, or extensions. Updated is omitted because the existing contract does not provide a consistent record-update timestamp.
- `lib/product-brain/confirmation-queue.ts`: exposes the full active collection alongside the unchanged seven-question shortlist. `lib/operator/business-service.ts` uses that collection for evidence and exact pending candidate lookup, and retains public source URLs.
- Candidate review and fact confirmation still invoke their separate existing server actions and permission-checked database functions. Editors can review; owners/admins can confirm eligible evidence. Controlled fields and prevented automatic resets preserve work after failed submissions.

## Verification

- 18 focused unit tests: explorer identity, overlapping conflict views, search beyond the shortlist, review/fact separation, blocked and already-promoted candidates, directives, sorting, business isolation, existing confirmation queue/service behavior.
- TypeScript, scoped ESLint without warnings, formatting, and production build.
- Actual components rendered in an isolated Next.js fixture app, outside the repository, with no database or external writes. Browser checks cover initial closed pane, selection, structured values, source links, Enter, Escape/focus, search and refresh, sort/filter, Back/Forward, exact and invalid candidate links, failed-save field retention, review followed by a distinct confirmation stage, viewer/editor restrictions, superseded evidence, empty/unavailable/no-results states, and business switching.
- Desktop at 1440px and responsive layouts at 1024, 768, 390 and 320px. Screenshots inspected at desktop and phone sizes. Mobile drawer and full-screen detail navigation pass; no horizontal overflow or uncaught browser errors.
- Additional history check verifies selection, saved view, sort and list scroll after focused detail, refresh and Back/Forward.
- Evidence: `reports/operator-ui/explorer/verification.json`, `desktop-list.png`, `desktop-detail.png`, `list-390.png`, `detail-320.png`. These images contain explicitly synthetic verification fixtures, not production business records.

## Limits and next check

The supplied hosted URL redirected to Vercel sign-in. The configured local database was not running. Authenticated live reads, database persistence for review/confirmation, and hosted deployment were not exercised. The fixture action checks verify interface behavior; existing unit checks verify service wiring, but neither replaces authenticated end-to-end database verification. Next: exercise the brief in an authorized authenticated preview, including a disposable candidate review and separate confirmation.

Browser testing exposed a React form reset that reverted the decision select after a failed action; preventing the reset fixed it and the full check passed. Initial fixture import/routing setup and two test-selector failures were corrected before successful verification.
