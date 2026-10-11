---
version: 10
slug: research-activity
primary_target: components/operator/research/studio/research-continuity.tsx
related_targets:
  - components/operator/research/studio/research-continuity.css
  - components/operator/research/studio/activity-controls.tsx
  - components/operator/research/studio/activity-inspector.tsx
  - components/operator/research/studio/version-explorer.tsx
  - components/operator/research/studio/research-audit.tsx
  - components/ui/editable.tsx
  - components/ui/animated-background.tsx
  - components/ui/collapsible.tsx
  - components/ui/hover-card.tsx
  - components/ui/select.tsx
  - components/ui/sonner.tsx
  - lib/research-studio/activity-editing.ts
  - lib/research-studio/source-assessment.ts
  - lib/research-studio/continuity.ts
  - lib/research-studio/versions.ts
  - lib/research-studio/store.ts
---

# Research activity and contextual inspection

Latest authority: the user's 2026-10-11 Needs Attention / Investigation Editor simplification request and supplied screenshot. Version 10 supersedes version 9's repeated inline context, 660px editing measure and colored attention statuses. Preserve the rounded activity section, established MarketInter font, application shell and existing research behavior. Prior paired Inbox/History composition remains superseded.

This extends the inherited Market identity at /preview/overview. Preserve Brief, integrated readiness, Protocol, sidebar, Research Plan, saved records and navigation. PRODUCT.md, DESIGN.md and design.json remain unchanged; scoped intentional deviations do not regenerate the global visual system.

## Direction contract

- THESIS: clear research problem, immediate context, precise editing or resolution, concise feedback and inspectable history.
- OWN-WORLD: existing MarketInter, near-black primary text, readable gray secondary text and white surfaces. Preserve the whole section's 16px outline and 24px desktop / 18px by 16px mobile padding. Attention statuses are neutral words, including Blocked and Needs input. Expanded rows have no filled background, frame or selection rail; source inspection and unrelated surfaces retain their existing system.
- STORY: Brief and readiness lead naturally into Research activity. Needs attention / Investigations start with four compact rows. Summary derives from actual state; View all expands in context and full history is a separate audit view. No permanent paired columns or nested activity scroll.
- TYPE: 21px section heading, 15px collapsed titles, 17px expanded title, 19px semibold question, 14px audience names and 12–13px supporting context/actions. Inline editing is bounded at 720px. Title → one context line → question → input/options → Save is the reading order. Major groups use 24–28px separation; related elements use 8–12px. Retain 200ms disclosure and the active-tab underline; reduced motion removes animation.
- FORM: retain React Aria GridList, Dice Editable and the existing primitives. Audience options use a native radio fieldset with an accessible hidden legend, attributed origin text, comfortable clickable rows and a subtle selected fill. The existing draft determines selection; custom input clears unmatched selections. Use a black Save changes button, quiet Cancel and a header collapse chevron. Keep the header mounted when its preview disappears so focus can return. A native section capture boundary lets radios handle arrows before GridList's row navigation. The inspector retains its 520px/940px/phone widths and existing resolution/history behavior.

## Behavior and truth boundaries

- Derive requirements/counts from shared saved research. Viewing, previewing or dismissing never resolves a condition. Hover/focus preview presents objective, scope, plan state and missing requirements without mutation.
- Population/question drafts contain value and original revision in tab session storage. Escape, collapse, view switching and reload preserve them unpublished. Suggestions come only from attributed saved context. Validate blank/length, stage edits and require explicit Save. A stale draft needs acknowledgement; storage/conflict failures remain visible.
- Source inspection follows Object → Problem → Resolution → Affected research → Additional context. Use actual source kind/status and concise problem text. Select stages assessment before Save/Cancel. Label source, investigation and branch links; group detail in one collapsed section and use one body scroll between fixed header/pinned actions.
- Group required inaccessible sources by stable identity, preserving all linked investigations/branches. Save assessment in one shared update. Keep resolved sources editable with revision/identity guards; never resurrect removed relationships. Recording available access does not grant permission, retrieve material or change content/collection/retrieval time.
- Guard immediate group Undo with every affected current revision and its checkpoint. Reuse the existing store/model. Preserve actual snapshots, independent audit events and the current limit of 50 pre-change checkpoints. Historical labels say Before; never invent authors, execution or unavailable history.
- Version comparison uses full structured snapshots, not truncated audit summaries. Desktop unified/side-by-side and mobile unified remain. Restore confirms, validates historical schema/plan relationships, checks current revision and preserves a recoverable checkpoint before replacement; Undo refuses newer/conflicted work.
- Full history retains search, investigation/revision/type/inclusive-date filters and original event IDs, values, timestamps, related-object links and legacy activity=history URLs. Unknown legacy dates remain unknown.

## Evidence and review

The current [editor simplification report](../../reports/research-studio/attention-editor-2026-10-11/README.md) and [browser receipt](../../reports/research-studio/attention-editor-2026-10-11/browser-verification.json) record a 50% reduction in visible editor copy, 73 unit tests across six suites, successful scoped lint/formatting/strict TypeScript/production build, 22 disposable browser check groups, eight captures and no page errors. Desktop 1440×900 / 1280×800 and phone 390×844 / 390×568 captures show the whole activity section and Save changes. Native radio keys, unpublished drafts, validation, Save/Enter/Undo, focus return, branch relationships and cross-tab conflicts are verified. The single mechanical scan has eight advisories, seven inherited from older design metadata and one for the intentionally neutral placeholder.

The earlier [activity packet](../../reports/research-studio/premium-activity-2026-10-11/REVIEW-PACKET.md), [verification receipt](../../reports/research-studio/premium-activity-2026-10-11/verification.json) and [gallery](../../reports/research-studio/premium-activity-2026-10-11/GALLERY.html) retain evidence for the broader activity and inspector work preceding this simplification. Their editor styling is superseded by version 10.

The original port 4371 now serves the successful production output and preserves its browser origin. Verification fixtures use isolated labelled sample research, block non-local requests and never replace user records. Records, attachment bytes, access assessments, plans and revisions remain browser-local. No provider/exact-plan execution, retrieval, permission grant, hosted write or deployment is established.

External Design Director approval is pending. The connected text sender cannot attach screenshots, and the previous Chrome extension upload lacked file-URL access. Use the user-authorized [manual packet](../../reports/research-studio/premium-activity-2026-10-11/MANUAL-SUBMISSION.md) for [Create Visual Research Prompt](https://chatgpt.com/c/6ac53616-c5d8-83ed-9686-be7c6157abce). Only an actual new response after rendered image review saying DESIGN APPROVED — STOP establishes approval. Prior feedback and local checks do not.
