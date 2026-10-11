# Research Studio migration, 9 October 2026

## Audit and feature parity checklist

Target: the exported HTML workflow in `../outputs/second-brain-open-design-2026-10-06`, integrated into this existing Next.js App Router application. The incumbent application already uses React 19, strict TypeScript, Tailwind 4, Radix/shadcn, Lucide and Motion. Existing unrelated dirty work is preserved.

| Legacy feature / source | Migration requirement | Verification |
| --- | --- | --- |
| Overview, `research-overview.html`, overview-studio/blueprint/console scripts | Research composer, inbox, saved investigations | Implemented; browser creation and restoration verified |
| `investigation-editor.html`, `research-studio-v3.js` | Brief, protocol, branches, proposals, revisions | Implemented; editor, proposals, rejection, undo and checkpoints verified |
| Market, unchanged modules listed in `reuse-manifest.json` | Preserve `/preview/research?tab=market` and source inspector | Existing components retained; route and existing focused tests verified |
| Customers, `research-customers-v2.html` | Preserve incumbent Customers view | Existing component and route retained; browser route checked |
| Competitors, unchanged React modules | Preserve competitor edits, findings, opportunities | Existing component and route retained; browser route checked |
| `second-brain-overview-studio-v3`, prototype v1 | Explicit validated import, original retained, no silent reset | Versioned migration and verified backups pass isolated fixture checks |
| Sidebar pin, pane widths, selection | Persistent preferences, overlay expansion, mobile drawer | Typed preferences retained; hover stability, resizing and drawer focus verified |
| Draft save, export, attachments, context references | Autosave, restore, import/export, metadata and readable text | Autosave/reload, text attachment inspection and actual Plate mentions verified |
| Local outline generation and refinement | Label deterministic assistance; safe typed changes | Shared plan changes verified; live AI explicitly unavailable |
| Simulated legacy runs | Preserve originals as archived preview records; do not replay | Archived original preserved; no fabricated execution or findings |
| Governed research API, authenticated business routes | Preserve permissions, budgets, provider secrets and existing execution | Existing engine retained; exact Studio plan execution adapter remains unavailable |

Inspected production HTML entry points and shared scripts, CSS/brand tokens, original React source modules, storage keys, package dependencies, and the authenticated research API. Versioned backup HTML files remain recoverable originals, rather than alternate active routes. Current Market uses the existing locally hosted MarketInter font, neutral dividers and selected rows. This visual identity governs the new Studio.

## Boundary

The existing research engine starts an automatic investigation from the saved business policy. Its API does **not** accept an arbitrary edited Studio plan. Calling that endpoint and claiming it executes the visible plan would be incorrect. Studio launch therefore requires a future exact-plan execution adapter. Existing authenticated automatic research remains reachable and unmodified. No production migration, provider call, spending or deployment is authorized by this local implementation.

Legacy browser storage is origin-specific. Same-origin data can migrate automatically after a verified backup; other origins use the visible JSON import/export controls. Unsupported/corrupt state is preserved and blocks autosave until recovery, rather than replaced with a blank draft.

Legacy HTML is retained until complete migration verification. All new UI changes are isolated to Research Studio and its entry point.

## Delivered application

- `/preview/research`: composer, actionable preflight inbox, filtered saved investigations.
- `/preview/research/studio`: freely navigable Brief, Research Plan and Sources views. The user's subsequent screenshot correction removes the global breadcrumb/search/save toolbar entirely. Launch and save status sit beside the view tabs; search, import and export live in the sidebar; history actions live with their editors.
- Brief: lazy Plate rich text, actual saved-knowledge mention nodes, section commands, text attachments, protocol disclosures, dates, editable tokens, presets and a structured template.
- Research Plan: resizable outline/editor/Copilot panes; sortable nested branches, questions, safe duplicate/delete/reparent operations; selected-branch editing; lazy React Flow dependency map and TanStack coverage table over the same plan.
- Copilot: saved conversations and unsent drafts, selected-branch/whole-plan context, metadata attachments, grouped typed proposals, non-mutating diff preview, validated apply, reject, monotonic revision checks, undo/redo and checkpoints. Local rules implement the requested enterprise/SMB split with independent validation. Responses clearly identify local assistance.
- Sources: planned/reference stages, URL identity checks, text inspection, access/freshness/date fields, branch assignments, evaluated citation records when present and evidence-safe deletion. Malformed imported links cannot crash the inspector.
- Launch: focused readiness sheet, counts/scope/methods/dependencies/resource limits, links back to relevant views and Save research plan. Launch investigation is disabled until exact-plan execution is connected.

The new client store uses `useSyncExternalStore`, one Zod-validated domain schema and explicit revision snapshots. All editors project that shared state. An externally restored Plate document is distinguished from typing so undo does not accidentally erase redo history. Research Plan uses the remaining viewport height even when a notice appears; Brief uses normal document scrolling. On tablets and phones, Outline, Editor and Copilot switch as full-width panes.

## Preservation and persistence

The new key is `second-brain-next-research-v1`. Original legacy keys remain intact, and a read-back-verified backup precedes automatic migration. Unknown legacy fields remain in each investigation's `legacy` payload. Simulated runs are archived preview records rather than live investigations. Imports merge copies when identities collide. Invalid/future state, write quota failures and another tab's updates never silently replace saved data. Unsaved edits remain exportable for recovery.

Migration checks use disposable fixtures with actual legacy field shapes. This is not proof that every user's data on a different origin has been transferred. Browser storage belongs to its origin: exporting JSON on the old origin and importing it on the new one remains necessary for cross-origin transfers. Saves here are browser-local, not authenticated hosted persistence.

## Components, versions and licenses

Existing Next 16.3.1, React 19.2.8, Tailwind 4, Radix/shadcn, Lucide, local MarketInter and framer-motion are reused. New packages were checked against the installed API and license metadata:

| Capability | Installed packages | License |
| --- | --- | --- |
| Rich text | platejs 53.3.15; basic-nodes/mention 53.0.0 | MIT |
| Dependency map | @xyflow/react 12.12.0 | MIT |
| Coverage | @tanstack/react-table 8.21.3 | MIT |
| Pane layout | react-resizable-panels 4.14.3 | MIT |
| Reordering | @dnd-kit/core 6.3.1, sortable 10.0.0, utilities 3.2.2 | MIT |
| Conversation scrolling | use-stick-to-bottom 1.1.6 | MIT |

TanStack Table uses the compatible v8 API deliberately. The unused slash-command dependency was removed. [Kibo Tree](https://github.com/shadcnblocks/kibo) source and its MIT license are retained under `components/ui/kibo-tree`; its animation uses the existing Motion library. [AI Elements](https://github.com/vercel/ai-elements) conversation source and adapted research-specific prompt/confirmation/checkpoint/source compositions retain Apache-2.0 attribution and license. Small protocol/date/token/upload primitives use existing controls instead of adding parallel libraries. No streaming provider is fabricated.

## Verification and captures

- `npm run build`: production compilation, strict TypeScript and route generation pass.
- Scoped ESLint runs with `--max-warnings=0`.
- Four focused Vitest suites pass 54 checks for Studio migration/state, existing Research, Market and the research engine. Fixtures are disposable and do not access production data or providers.
- `node scripts/verify-research-studio.mjs`: 55 production-browser checks pass with zero runtime/console errors against a localhost server in disposable browser contexts. The script refuses a non-local target.
- Captures cover 1600×900, 1440×900, 1280×800, tablet and phone; Brief and Sources have additional narrow captures. The final machine-readable result is browser-checks.json (local evidence omitted from Cloud snapshot: `../reports/research-studio/browser-checks.json`).

Reviewed captures: Overview (local evidence omitted from Cloud snapshot: `../reports/research-studio/overview-1600.png`), Brief (local evidence omitted from Cloud snapshot: `../reports/research-studio/brief-1600.png`), Plan and diff (local evidence omitted from Cloud snapshot: `../reports/research-studio/plan-diff-1600.png`), Map (local evidence omitted from Cloud snapshot: `../reports/research-studio/map-1600.png`), Sources (local evidence omitted from Cloud snapshot: `../reports/research-studio/sources-1600.png`), preflight (local evidence omitted from Cloud snapshot: `../reports/research-studio/preflight-1600.png`), phone Plan (local evidence omitted from Cloud snapshot: `../reports/research-studio/plan-390.png`), phone Brief (local evidence omitted from Cloud snapshot: `../reports/research-studio/brief-390.png`), phone Sources (local evidence omitted from Cloud snapshot: `../reports/research-studio/sources-390.png`). Screenshot records use explicitly disposable planning fixtures, not collected research evidence.

Browser checks found and repaired mobile pane wrappers, competing view navigation, external editor restore clearing redo, keyboard drag event interception and drawer focus return. Screenshot captures retain the cursor styling to avoid inserting temporary DOM attributes while an existing route hydrates. Legacy pages remain recoverable originals.

## Remaining integration work

The 2026-10-10 refinement completes the requested visual components within the user's explicit frontend-only scope. See [component changes, screenshots and local checks](RESEARCH_STUDIO_COMPONENTS.md). It does not authorize or implement the integration work below.

Authenticated Studio persistence, real provider streaming and exact-plan execution/monitoring are unavailable in this implementation. Binary uploads retain metadata; parsing binary documents needs the existing product's document service. Legacy simulated timelines are preserved as archived records, never counted as live evidence. No production deployment, hosted schema change, provider acceptance, retrieval or paid model run is claimed. The next integration should authorize and validate an exact typed plan at the existing server/worker boundary before enabling Launch.
