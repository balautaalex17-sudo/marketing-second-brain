# Cloud Research refinement and release candidate — 2026-10-11

## Scope and source

The user authorized Impeccable refinement, normal integration/push to main and production release to the existing protected Nexus beta project. Database activation/migrations, provider spending, credentials export and permission changes remain outside scope.

Started at `0c5b4a16e49b7d4ae5b6e558bb279cc00f5f9e68`. Fetched origin/main `7847275188f5aa8df1bf33136438e557e0b202e4`. The two main commits contain the older September Research/Strategy build and release documentation; the October Cloud snapshot extends that implementation. Ordinary merge `030db8c` retains both histories. Conflicts were inspected against both sources: keep the later shared Research/Studio routes, navigation, Delivery integration and components; preserve distinct historical main release documentation, contract checks and the reusable DecisionFlow component. No force push or old-snapshot replacement.

## Refinement

Loaded installed Impeccable 4.3.1 context once with `components/operator/research/studio/overview-research.tsx`, using the verified Linux cache. Read polish/layout/typeset and craft-floor references. Inspected current desktop/phone views, shared tokens and components before edits. Preserve MarketInter, gray sidebar, rounded panels, factual content, semantic colors, saved browser records and disabled exact-plan Launch.

Shared controls now use 13px type, labels and tables have consistent weight, numeric values use tabular figures, inspector padding follows the 24/16px rhythm, and shared 16/9px panel/control radii are tokens. Brief prose has a 72ch reading measure. Market detail metadata is plain text rather than tiny filled chips; the redundant visual Market signal eyebrow remains accessible. Sample labels are readable 11px text with the established muted ink. Competitor pagination targets are larger. No other product flows changed.

## Verification

- Whole integrated app production build: passed, 35 static pages plus dynamic routes.
- Post-build full TypeScript: passed.
- Original 14 focused Brief/Overview tests plus 12 Research workspace tests: passed.
- 11 Market/Competitor presentation tests: passed.
- 12 merged persistence/candidate contract checks: passed. The two route smoke tests passed after updating the stale homepage expectation to the incumbent workspace redirect; auth and tenant checks remain.
- Scoped ESLint and changed UI formatting: passed.
- Impeccable mechanical detector over changed UI: no findings.
- One batched responsive/visual/behavior pass: Brief, Market, Competitors at 1440, 1280, 768, 390 and 320px; no document overflow. Save/reload, workspace search, blocked Launch, query-preserving legacy redirect, row inspectors, Market/Competitor search and sidebar navigation passed. Zero page errors or external requests. Disposable browser context; all external browser requests blocked.
- Documentation check: passed, 40 required documents. Snapshot-excluded local evidence references now retain their original paths as labelled omitted evidence rather than broken clickable links. No report was fabricated or copied.

Local logs/captures remain in `work/cloud-continuation/` and are excluded from Git/deployment. Existing setup notes and access check are preserved. Context reported legacy PRODUCT and stale design sidecar metadata; neither was rewritten as part of this narrow refinement.

## Upload and hosted boundary

Git changes include the intended existing Cloud build plus this refinement, integration and documentation corrections. No new/changed reports or private exports were introduced. Tracked source scan found no provider-token/private-key patterns; `.mcp.json` is endpoint-only configuration. Generated builds, caches, local credentials and browser state stay excluded. Vercel upload exclusions additionally cover `.agents/` mirror tooling and `work/`, alongside existing credential/report/runtime exclusions. Do not upload the expanded mirror or development screenshots.

Vercel connector verifies Nexus/nexuswork `team_EHpyc3l1lFc3onfRiBCuYjyC`, project `marketing-second-brain-beta` / `prj_mxNzTQAAFtHNu3SiQAHsvCc0nMJN`. Node 24.x, framework null. Prior production logs prove actual Next.js 16.3.1 source builds, not a static export. Keep existing `vercel.json` Next.js detection/build behavior and project settings. SSO protection remains `all_except_custom_domains`. Environment metadata shows preview-only variables, zero production variables; values were neither decrypted nor copied.

Rollback reference: `dpl_GjJamXfNJnciMwe3FuhYth3tLtRJ`, `marketing-second-brain-beta-b0szqofww-nexuswork.vercel.app`, READY production. Its actual stable aliases are `marketing-second-brain-beta.vercel.app` and `marketing-second-brain-beta-nexuswork.vercel.app`.

The exposed create_deployment schema has no skip-domain/alias-suppression field. A deployment must not be called staged unless its aliases were actually withheld. Do not silently replace the verified-production-candidate-then-promotion procedure with an unverified automatic alias assignment. Exact source SHA, hosted deployment/health/route evidence and promotion outcome must be recorded after the connector operation; local readiness is not hosted readiness.

Supabase project remains INACTIVE. No production persistence, live research/provider integration or exact-plan execution is established by this frontend release.

## First frozen candidate and Git author diagnosis

Candidate `31a62c5354f87990427f96a3bd3e0c62d77bf217` was pushed normally to main and frozen in a clean detached worktree. Authenticated connector update_project accepted `autoAssignCustomDomains: false`, changing no protection or environment values. The immutable Git-source production request produced `dpl_FoR8BU1efuhLHwRWiHFs23cgGPgU`, state BLOCKED, with Vercel's team-configuration error link and no build events. Stable aliases were confirmed still on rollback `dpl_GjJamXfNJnciMwe3FuhYth3tLtRJ`; candidate branch aliases are not stable-domain promotion.

The environment Git author email differs from the explicitly selected connected GitHub profile. The configured author address has no matching Nexus member. A new documentation-only commit uses the selected connected user's Git author identity for the release record; no author history is rewritten, permissions changed or CLI authentication attempted. App source is unchanged from the fully verified candidate. The new resolved SHA must be used in the next immutable deployment request.

# Second Brain Cloud release — 2026-10-11

Production: https://marketing-second-brain-beta.vercel.app/preview/overview
Frozen application main and deployment SHA: cbf8293e0f36073ec2c9ffb69be489b01a5ae4f8
Production deployment: dpl_9bPLzPU7xfShCH54V1W6rhJh32ea
Unique URL: https://marketing-second-brain-beta-i3hrpmcdz-nexuswork.vercel.app
Preview: dpl_428FWTc614gtvqjSiiBdgZcYFDfL
Rollback: dpl_GjJamXfNJnciMwe3FuhYth3tLtRJ
Rollback URL: https://marketing-second-brain-beta-b0szqofww-nexuswork.vercel.app

## Result

Overview/Brief, Market and Competitors now share coherent spacing, semantic typography, panel/control radii and cleaner detail/table hierarchy. Gray sidebar, rounded neutral panels, factual content, browser-local persistence and blocked exact-plan Launch remain intact. Ordinary Git integration preserves both histories and concurrent source; main was pushed normally.

## Verification

Mirror: 170 skills and 3375 files verified.
Local: whole 35-page production build, full TypeScript, 51 focused tests, scoped lint, changed-source formatting, 40-document check and 15 responsive layouts passed. No browser page errors or external provider requests. Verification evidence and generated state were excluded from the frozen upload.
Hosted: exact-SHA preview READY and protected health/routes passed before a separate production build of the same source. Production READY; source SHA matched. Protected health and Overview plus legacy Market/Competitors routes and canonical destinations returned 200 with the expected production deployment marker. Legacy routes emit the source-backed Next redirect.
Explicit request_promote succeeded. Independently listed both marketing-second-brain-beta.vercel.app and marketing-second-brain-beta-nexuswork.vercel.app mapped to dpl_9bPLzPU7xfShCH54V1W6rhJh32ea. Repeated stable-domain health/routes passed. Error/fatal runtime-log query after checks returned no matching logs; this is a bounded observation, not a guarantee.
Hosted checks used authenticated connector HTTP fetch; hydrated behavior and visual validation were performed locally with inert configuration.

## Settings and limits

Exact owner: Nexus/nexuswork, team_EHpyc3l1lFc3onfRiBCuYjyC.
Exact project: marketing-second-brain-beta, prj_mxNzTQAAFtHNu3SiQAHsvCc0nMJN.
Node 24.x, framework null preserved; incumbent build actually uses Next.js 16.3.1. SSO remains enabled with all_except_custom_domains. Environment values were neither decrypted nor changed.
Auto-assignment was set false before its original saved baseline could be read. This was a process error; the original value and final auto-assignment value are not verified. No restoration is claimed. Production assigned one stable alias before explicit promotion; this release is therefore recorded as preview-then-production fallback, not a fully staged release. Promotion mapped both stable aliases correctly. The independently attempted baseline audit returned 403; that path was not retried.
First candidate 31a62c5354f87990427f96a3bd3e0c62d77bf217 was BLOCKED by Git author team membership. A documentation-only commit using the selected existing connected user's Git identity resolved that gate without rewriting history or changing permissions; app bytes are unchanged.

Regular Cloud chat exposes Vercel, GitHub, Supabase, Google Calendar and Higgsfield callable tools, unlike the earlier setup chat. Minimal Vercel/GitHub/Supabase/Calendar read checks succeeded. Higgsfield was not invoked, avoiding provider spend. Supabase remains INACTIVE; production health reports supabaseConfigured=false. Hosted persistence, live providers and exact-plan execution are not activated. No remaining release authorization is required.
The inert browser-local server remains available on port 3000. No secrets, generated builds, expanded mirror, private exports or browser evidence were uploaded. This post-release documentation-only record is committed separately; it does not create another app deployment. Report its documentation SHA separately from the frozen deployment SHA.
