# Execution threads

Implemented on 2026-09-10 after the user requested Organic / Paid media execution with Codex-style expandable agent threads, progressive writing, and visibility into statistics checks and the whole execution chain.

## Interface

Creation simplification (2026-09-10): New thread replaces the old Work type dropdown in Queue, Campaigns and Experiments. It opens the shared composer with the current lane/app filter and keyboard focus in the prompt. The five existing optional templates create the same governed plans. Results and Reviews contain no top-level creation controls; legacy draft import remains in Queue. Internal work types and all approval/version boundaries are unchanged. Opening the composer alone never saves a record.

This refinement passed all 18 hosted browser checks, local browser checks, TypeScript, lint, formatting, documentation validation and builds. The new coverage verifies desktop/phone creation, focus, navigation without writes, saved-plan reloads and review/result controls. Preview evidence: `.operator-ui/hosted-simplify/` and [beta deployment](BETA_DEPLOYMENT.md).

Execution opens in Threads. Organic and Paid media select the record lane; Queue, Campaigns, Experiments, Reviews and Results remain alternate views of the same records. A thread includes the saved brief, expandable work steps, supplied assets, recorded activity and links to the exact-version plan, reviews, results, Brain and Measurement.

Work templates cover video/social, campaigns, performance checks, research and copy/content. The composer creates a governed versioned plan, not an agent invocation. Its app selector records intended destinations. Organic includes owned channels and research; Paid media includes paid performance work even when no spend is proposed.

App filtering (2026-09-10): Filter by app applies within the selected media lane across all six views. Platform families normalize Google Ads, Instagram Reels, TikTok Ads and similar names; a record matches its current plan or asset destinations. Unknown destinations remain accessible under Other apps / manual. The URL preserves the filter through view/lane changes, thread and detail links, and reloads. Clear app filter restores all apps without changing saved records or the selected media lane.

The app-filter refinement passed 36 targeted unit/service checks, all 16 hosted browser checks, TypeScript, lint, formatting and local/cloud builds. Hosted evidence: `.operator-ui/hosted-app-filter/`. The earlier full-suite count below describes the preceding thread implementation.

The steps expose:

- Evidence, source conflicts, readiness and prerequisites.
- Audience, strategy, hypotheses and success criteria.
- Copy, images, video briefs, voice/caption/render dependencies and asset rights.
- Exact-version claims, creative, plan, execution and budget reviews.
- Schedule, account, each app's unconfirmed publishing status, action receipts and stop state.
- Spend limits, quality rules, pacing and monitoring dependencies.
- Measurement scope, freshness/quality, reach, engagement, video completion, click/cost metrics, attribution, conversions, revenue and missing costs/customer history.
- Result interpretation, next action and reviewed learning candidates.

## Architecture and truthfulness

`lib/execution/threads.ts` projects the existing immutable execution record. It calls the existing readiness rules and reads only current-version attempts, outcomes and learning candidates. It never creates an event or promotes knowledge. `Plan.mediaLane` is optional for stored-record compatibility; legacy records derive their lane from paid work type or positive proposed spend. No database schema migration is introduced by this optional JSON plan field.

`components/operator/execution/threads.tsx` owns presentation and composer state. Saves still go through the existing demo lock/revision writer or authenticated server action. Links retain the record identity and version review boundary. A result-level receipt does not become a per-app publication confirmation. Supplied assets and operator interpretations do not imply an agent generated them.

The explicit demo replay progressively reveals explanations and highlights steps. It performs no jobs and changes no record, approval, provider state, spend or learning. It supports pause/resume/close, stops work on unmount, suspends text updates in hidden tabs and respects reduced-motion changes. Native details/summary elements retain keyboard disclosure. All explanations are readable without animation.

Real AI generation, video rendering, publishing, automatic monitoring and provider statistics still require their previously documented integration and approval gates. Unknown measurements are never displayed as invented zeroes. The app picker lists planning destinations, not connected integrations.

## Verification

- 91 Vitest files / 983 tests passed, including five new projection/template checks and the existing workflow/service regression tests.
- TypeScript, repository lint, formatting and local production build passed.
- Browser coverage includes the complete existing simulated approval/result/learning loop; four widths (1440, 1067, 768, 390); Organic/Paid isolation; video briefs and per-app steps; persistent app selections; progressive text/pause without storage writes; reduced motion; keyboard accordions; and failed saves retaining the prompt.
- Existing local-only browser configuration remains restricted to localhost. Hosted verification uses an ignored harness restricted to the exact authorized preview.
- All 13 local and 14 hosted browser checks passed. The final cloud build including TypeScript passed; deployment `dpl_HjmJiJBGRzkRyhWWhZ1kvJisJU7t` is READY.

Local test logs are in `.operator-ui/thread-*.log`; browser evidence is in `reports/execution/`. Preview identity is recorded in [beta deployment](BETA_DEPLOYMENT.md).

Next tester action: open Threads, choose Organic or Paid media, select Video & social or Check performance, choose apps and create a thread. Expand its steps and play the demo walkthrough; use Open plan for the real version/review controls.
