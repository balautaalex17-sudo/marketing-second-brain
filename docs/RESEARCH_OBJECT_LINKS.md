# Research object navigation

The 2026-10-11 Research Object Links request replaces inconsistent object actions with one neutral navigation component. Navigation stays separate from research editing, source assessment and version restoration.

## Component

`components/operator/research/research-object-link.tsx` accepts `type` (`source`, `investigation`, `branch`), `label`, `href`, optional `description`, `variant` (`compact`, `preview`) and optional `disabled`. Native Next.js Link props remain available, including `onNavigate`, `target` and `aria-current`.

Compact links use 13px text, a monochrome object icon and a chevron. Providing a description adds an existing shadcn Tooltip that opens on hover or keyboard focus and dismisses with Escape. Preview rows show a 14px object name, its type and 13px saved context. Both variants have neutral hover and pressed backgrounds, a visible keyboard focus ring and reduced-motion support. Coarse-pointer compact links have a 44px minimum target. Disabled objects render without a destination or Tab stop.

Internal destinations use a chevron. External URLs and `target="_blank"` use an up-right arrow; new tabs include an accessible announcement and default `noopener noreferrer`. Links have no permanent underline, pill shape or outlined button shell.

```tsx
<ResearchObjectLink
  type="branch"
  label={branch.title}
  href={researchTargetHref({
    investigationId: item.id,
    view: "Research Plan",
    objectId: branch.id,
  })}
  description={item.brief.title}
  variant="preview"
  onNavigate={(event) => {
    event.preventDefault();
    onOpen({ investigationId: item.id, view: "Research Plan", objectId: branch.id });
  }}
/>
```

Use `onNavigate` for existing in-place navigation. It handles normal internal navigation while modifier-clicks use the real URL. `researchTargetHref` in `lib/research-studio/navigation.ts` records the investigation, exact source or branch, view, focus/requirement and proposal review. Its optional second argument carries the originating branch through a source link, including a new tab, so Return reaches that branch. A copied branch URL selects the branch directly from the URL; reading it does not automatically save a preference. Deliberate branch selection still updates the existing preference and address.

Links preserve the surrounding keyboard pattern: ordinary lists and the Inspector use Tab, while the existing React Aria activity grid uses Tab to enter a row and Left/Right to reach its controls. Enter activates the focused link. Removed history objects render as disabled links rather than opening another object.

## Integrated surfaces

- Research Inspector: affected sources, investigations and branches; attached sources; additional branch context; pinned investigation navigation.
- Research Activity and full history: investigation actions and related recorded objects.
- Source references: assigned branch references, Copilot references, Sources register and original URLs, Brief source details/PDF/reference actions, research search results and the engine's original-source action.

The old object-link selectors and reference-card/Source-row implementations are removed. Collection stages, source access, freshness, saved revisions and navigation callbacks remain caller-owned. This component does not grant access, retrieve material or change research records.

## Verification

Verification passed: 31 unit tests across four focused suites, scoped ESLint, and an optimized production build including TypeScript and 35 static pages. The manual design detector reported no findings.

23 disposable browser check groups passed at 1440×900 and 390×844, with eight captures and no runtime errors or business API requests. They cover Inspector destinations and states, native Ctrl-click, nested source/branch context, source references and external arrows, Return/reload, activity-grid keyboard navigation, hover/focus previews and Escape, reduced motion, touch targets and typed history links. Navigation leaves investigation records unchanged. The local verification receipt (local evidence omitted from Cloud snapshot: `../reports/research-studio/object-links-2026-10-11/verification.json`) records the completed run.

The existing cross-tab guard also remains active when another tab saves a scroll preference. Pure link opening is checked separately from those existing preference writes. The local preview runs at `http://localhost:4391/preview/overview`; one completed runtime build is retained. The superseded dev build and final webpack build cache were removed, freeing 1,030,682,421 bytes, with the preview still returning HTTP 200. Cleanup receipt (local evidence omitted from Cloud snapshot: `../reports/research-studio/object-links-2026-10-11/cleanup.json`).

The repository-wide documentation checker still fails on existing absolute links with spaces in `reports/research-studio/inbox-history-2026-10-11/FINISH-REVIEW.md` and `reports/studio-navigation/HANDOFF.md`. Its failures do not name this component's documentation or receipts. No further retry was attempted without changing those unrelated inputs.

This is a local frontend change. Browser-local storage, conflict detection and execution boundaries remain in place; no hosted release or external design approval is implied. The preview uses a separate local origin, so existing research records on other ports are preserved.
