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
