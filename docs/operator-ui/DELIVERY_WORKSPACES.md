# Create & test and Results & learnings

Local implementation, 2026-09-29. Entry points: `/preview/delivery?tab=work` for the labelled browser sample and `/app/businesses/[businessId]/delivery?tab=work` for authenticated workspace data. The eight tab names are `work`, `experiments`, `campaigns`, `creative`, `live`, `review`, `learnings`, and `decisions`.

## What each page owns

| Page | Behavior |
| --- | --- |
| Work | Groups execution records by production state; creates and edits briefs, links approved commitments, and prepares linked campaigns or experiments. Completed work remains retrievable. |
| Experiments | Saves questions, design, eligibility, allocation, variants, exact approved asset versions, measurement definitions, guardrails and evaluation conditions. Running observations stay provisional. |
| Campaigns | Saves channel-specific configuration, account, destination, schedule, budget and attribution; exposes exact-version readiness and approval requirements. |
| Creative | Offers a visual grid and list, text or hosted-media previews, version comparison, review and approval, reusable placements and linked variations. Editing creates a new unapproved version. |
| Live | Derives active execution from the same records; shows pending requests, observed state, recorded checks, stale or unknown tracking, incidents, assignment and evidence-backed resolution. |
| Review | Combines factual outcomes, measurement snapshots and interpretation. Review state, data validity and interpretation are independent. Corrections retain previous snapshots and require fresh review. |
| Learnings | Saves scoped claims, supporting and opposing evidence, limitations, lifecycle, evidence assessment, revisions, supersession and merges. Knowledge promotion is a separate reviewed consequence. |
| Decisions | Previews exact consequences, records approval separately from application, checks target and evidence revisions, applies once, and links the affected record. |

Search, filters, cycle, selected record and detail section survive refresh through URL state. Inspectors begin closed; desktop uses a contextual panel and phones use a native modal dialog with Escape and focus restoration. Failed saves remain visible inside the editing dialog.

## Shared model and feedback loop

The implementation extends the existing `ExecutionRecord` plan with optional `marketing` metadata. Work, Campaigns, Experiments, Creative and Live are views of those records, not separate campaign databases. Creative approvals and placements identify the exact execution record, plan version and asset ID. Existing results and legacy learnings remain available.

The existing versioned `Strategy` aggregate gains optional `delivery` data for measurement history, assessments, scoped insights, incidents, checks, proposals, accepted knowledge and assumption assessments. Existing schemas remain backward compatible. Existing Button, Badge, Dialog, IntelligenceWorkspace and WorkspaceShell components remain the visual foundation.

Roadmap's Prepare action opens its linked Work record. New drafts use the selected planning cycle. A brief can create a child campaign or experiment without starting delivery; the child preserves its cycle and roadmap origin, including legacy commitment links, and checks initiative dependencies before launch. Research and Strategy receive result and learning references from the same selector. Reviewed outcomes update the linked commitment's outcome-review marker without automatically closing the initiative. Measurement corrections reopen that review. Accepted knowledge and assumption assessments appear in Context with provenance.

Consequences can create a research question, submit an unapproved priority candidate, draft a Direction revision, request bottleneck reassessment, record an assumption assessment, promote scoped knowledge, or close an initiative after completion and outcome review. They do not approve roadmap work or spending. Changed evidence, including a result behind a source learning, flags dependent proposals for fresh review.

## Storage and permissions

Migration: `supabase/migrations/20260929160914_delivery_review_workspaces.sql`.

It reuses existing execution and strategy tables and RLS policies. Trusted service functions lock the current planning revision and referenced execution revisions before saving. Membership, archive state, reviewer permissions, immutable measurement/review history and request IDs are checked in PostgreSQL. No new provider credentials or browser write grants are introduced.

The connected page becomes read-only when the migration or execution storage is unavailable. Viewers cannot write; approval and application require owner/admin authority. Server actions derive the actor from the authenticated session. The migration was verified in a disposable in-memory PostgreSQL instance and has not been applied to a hosted database.

## Verification

Commands run from the repository root:

```powershell
npm run typecheck
node_modules/.bin/vitest.cmd run --configLoader runner tests/delivery tests/execution/service.test.ts tests/unit/strategy-workspace.test.ts tests/unit/research-workspace.test.ts tests/unit/strategy-service.test.ts
node_modules/.bin/playwright.cmd test --config tests/delivery/playwright.config.ts
# PGLITE_TEST_MODULE points to an existing local @electric-sql/pglite entry point.
node tests/delivery/verify-db.mjs
npm run build
```

The focused run covers calculations, exact-version approvals, stale tracking, independent review dimensions, immutable corrections, indirect evidence changes, supersession, stale decisions, single application, role checks and authenticated storage failures. Browser workflows cover roadmap → brief → campaign, asset revision with unchanged placement, a safe test launch with separate confirmation, incident acknowledgment, result review → learning → research consequence, concurrency errors, deep links, history and responsive keyboard behavior. Database checks use the actual migrations and an isolated fixture.

Local results: 61 focused model/service/regression tests, 26 disposable PostgreSQL checks and ten browser scenarios passed. The final cycle-linking correction reran the safe launch, roadmap-to-campaign and selected-cycle browser scenarios. Typecheck, scoped lint across all affected TypeScript surfaces, documentation validation and the production build passed. The fresh finish reviewer scored all four requested visual fixes resolved and returned `ship`, limited to those fixes: historical metric identity, mobile row wrapping, fractional input validation and the redundant inspector label. General agents substituted for the unavailable named review/documentation roles. Captures are under `.impeccable/review/delivery-*.png`; build and repository test logs are retained beside them.

The full repository test run reported 1,214 passing, four failing and two skipped tests. The four existing homepage/Context source-contract failures and three existing `.operator-ui` CommonJS lint errors are also documented in `STRATEGY_WORKSPACE.md`; unrelated helpers were preserved. Paid model and disposable external-database test opt-ins were disabled for the full run.

The final production build passed after the cycle-linking correction. A scoped read-only review found no regressions in selected-cycle defaults, inherited roadmap origins or dependency checks across the sample, authenticated service and readiness displays.

## Beta production release

On 2026-09-29 the eight-page sample UI was promoted to [the protected beta production address](https://marketing-second-brain-beta.vercel.app/preview/delivery?tab=work) as deployment `dpl_DMvwizX7eKA5skDGn4QqdkEW9Fkc` (READY). The stable URL, route and health check passed; the immediate runtime-error scan found zero errors. This was a direct working-tree upload with no Git commit or push. See [the deployment record](BETA_DEPLOYMENT.md).

Production has no Supabase environment variables, and the live database lacks the Strategy and Delivery migrations. Connected saving is therefore unavailable there. The sample remains clearly labelled and browser-local.

## Integration limits

- No hosted migration, provider launch, publishing, outbound message or paid generation was performed.
- Provider publishing and spend remain blocked by the existing governed release gates. No fake provider action reports success. The sample's isolated integration uses explicit synthetic receipts and never contacts a provider.
- Experiment designs can be saved. Authoritative experiment launch still requires the existing Ledger adapter and its approval gates; this workspace does not add that adapter.
- Creative supports authored text and existing hosted media URLs. It does not add media storage/upload, generic image/video editing or a generation integration.
- Measurements and health checks are explicitly sourced operator records. No automatic provider synchronization or statistical significance estimator is implied.
- Authenticated hosted persistence remains unverified until the required migrations and environment are configured. The local sample is stored only in the browser and uses one shared dataset across Context, Research, Strategy and Delivery.

## Main files

- `components/operator/delivery/`: navigation, registers, inspectors and editors.
- `lib/delivery/`: schemas, shared selectors, governed commands, service layer and isolated sample.
- `app/delivery.css`: scoped layouts and responsive behavior.
- `app/(protected)/app/businesses/[businessId]/delivery/`: connected page and server actions.
- `app/preview/delivery/page.tsx`: labelled sample.
- `tests/delivery/`: model, service, browser and database checks.

Legacy Results links from Context and execution route to Review. The visible workspace navigation has no separate Results page.
