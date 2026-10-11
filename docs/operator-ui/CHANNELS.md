# Channel portals

Status, 2026-09-19: eight portals remain available; hosted saving now verified on protected preview `dpl_5NRjLhpjULgJAESX795V1CSKiLNr`, READY with no aliases. TikTok setup persists after reload and its first content preparation draft appears in Execution. Both records are revision 1 drafts, with zero attempts and zero spending authority. Live provider connections and automation dispatch remain unconfigured.

## Product scope

The owner requested TikTok, Meta Ads, Google Ads and organic account/tool portals, then delegated organic selection to the product documents. Nexas Work's reviewed profile includes language learning, writing feedback, speaking and classroom workflows. Short demonstrations motivate TikTok, Instagram and YouTube as initial hypotheses. Facebook Pages and LinkedIn are separate teacher-facing hypotheses. Advertising portals include Meta Ads, Google Ads and TikTok Ads. No account, handle, audience, performance or paid demand is fabricated.

Routes: `/app/businesses/[businessId]/channels` and `/channels/[channelId]`. Main navigation, command search and Settings link to Channels for authenticated workspaces. Public/unconnected navigation is unchanged.

Each portal contains official account/developer tools, four platform-specific setup checks, optional account identity/link/notes, a preparation workflow and a results-check workflow. Organic work prepares a content draft; paid work prepares a campaign draft. No fake Connect button, running switch or success receipt is shown. Native platform tools open separately.

## Storage and authority

Reuse Execution's authenticated command boundary and immutable versions. `Plan.channelSetup` is optional typed metadata, validated for platform IDs, valid checklist steps and HTTPS platform links without credentials, query parameters or fragments. No new table, migration, token store or OAuth callback is introduced.

Server actions recheck current business membership and archive state. Viewer/archived/unconfigured writes fail closed. Setup uses an expected revision to reject stale writes. Unchanged saves do not add versions. Preparation uses a deterministic ID scoped to tenant, business, channel and recipe so repeat clicks return the same work item. All work starts in `draft`, with no attempts, zero spend authority and unresolved provider prerequisites. Completing the checklist never confirms a connection or authorizes publication.

Resolved 2026-09-19: the owner signed in and explicitly approved configuring the existing server-only Supabase secret in Vercel Preview. The first save then exposed a compiled-public-environment validation issue, fixed by combining `getPublicEnv()` with runtime secrets. No secret is stored in the repository or local environment file. AI and paid-ad flags remain disabled.

Compatibility: existing Execution records need no migration. New records carrying `channelSetup` require this or a later reader; earlier preview builds use a strict plan schema and cannot read the added field. Use a compatible build for rollback once these records exist.

## Platform sources

Checked 2026-09-17. These sources establish platform requirements, not this business's eligibility or access.

- [TikTok Content Posting](https://developers.tiktok.com/docs/en/content-posting-api-get-started): approved permission/user authorization and audit requirements for public Direct Post.
- [Meta's official Instagram workspace](https://www.postman.com/meta/instagram/documentation/6yqw8pt/instagram-api): professional accounts and route-specific publishing requirements.
- [Facebook Pages posts](https://developers.facebook.com/docs/pages-api/posts/): Page publishing reference. Direct automated retrieval was unavailable; the portal directs operators to verify the current requirements.
- [YouTube uploads](https://developers.google.com/youtube/v3/docs/videos/insert): OAuth and visibility restrictions for unverified projects.
- [LinkedIn access](https://learn.microsoft.com/en-us/linkedin/marketing/increasing-access?view=li-lms-2026-01): Community Management application/tier requirements.
- [Meta Marketing API](https://developers.facebook.com/docs/marketing-apis/): current permissions must be checked for reporting versus management.
- [Google Ads API access transition](https://developers.google.com/google-ads/api/docs/api-policy/developer-token): September 9, 2026 developer-token sunset and Cloud-project-based access. Do not reuse older API Center token instructions.
- [TikTok API for Business](https://business-api.tiktok.com/portal): separate advertiser integration.

## Verification

- 34 tests pass across channel preparation, Execution workflow and channel filters. Tests cover URL/step rejection, draft-only zero-budget behavior across all recipes, immutable history, stale writes, repeat-click deduplication, identity scoping and denied/unconfigured writes.
- TypeScript, scoped ESLint and production build pass.
- Authenticated local UI loaded the real business with no server credential. All eight portals rendered the expected form/guide, disabled unavailable saves, and fit at 390px. Index fits at 390px; TikTok fits at 320px. An unsaved checkbox change does not alter the unconnected label. Desktop screenshots inspected. No browser application errors observed.
- Hosted save/reload, workflow handoff and server-side persistence verified on 2026-09-19. Two records are draft revision 1 with no attempts. Twenty focused regression tests and local/cloud builds pass. See saving evidence (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/nexas-session/channels-saving-verification.json`).

Next: review the saved content preparation plan and establish real account identity and permissions. Platform authorization, connector implementation, content review and any spending approval remain separate later work.

## Changed code

- `app/(protected)/app/businesses/[businessId]/channels/`: authenticated hub, portal routes and server actions.
- `components/operator/channels/channel-portal.tsx`, `app/channels.css`: forms, workflow controls and responsive presentation.
- `lib/channels/`: dated official-tool catalog, input validation, preparation plans and persistence adapter.
- `lib/execution/contracts.ts`: optional setup metadata, leaving the existing command and approval boundaries intact.
- `components/operator/workspace-shell.tsx`, business Settings and `app/layout.tsx`: navigation and stylesheet integration.
- `tests/unit/channel-portals.test.ts`: validation, persistence and authority boundaries.
