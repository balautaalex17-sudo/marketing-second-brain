# Research Studio frontend components

Updated 2026-10-10 following the referenced “Create Visual Research Prompt” conversation and the user's explicit frontend-only scope.

## Design Director iteration

The latest iteration replaces the fragmented Studio bars with one investigation header and puts Outline / Map / Coverage inside the central workspace. Full branch titles, separate main/nested counts and a restrained selected state strengthen the outline. Research questions lead the branch editor; method, required source categories and validation remain visible and editable.

Copilot now presents one active proposal, a selector for additional pending changes, collapsed conversation/history and an anchored composer. Exact unified/split diff values follow the real Apply rules, and stored review receipts survive the 50-revision undo limit and JSON reload. History retains reviewed changes and searchable checkpoints. Phone/tablet question layout and the phone Brief toolbar have been corrected.

Changed frontend files are `components/operator/research/studio/{app.tsx,outline.tsx,branch-editor.tsx,brief-editor.tsx,copilot.tsx,proposal-card.tsx,coverage.tsx,plan-map.tsx,director.css}`. Local receipt storage/presentation lives in `lib/research-studio/{model.ts,presentation.ts}`; the durability regression test is in `tests/unit/research-studio-presentation.test.ts`. `next.config.ts` supports an explicit alternate build directory for the isolated review preview; normal builds retain the default.

Production build/full TypeScript, scoped lint, 23 focused model tests and 66 disposable browser checks pass. Actual production screenshots at 1440 × 900 and responsive captures at 1280/1024/768/390/320 are in the review packet (local evidence omitted from Cloud snapshot: `../reports/research-studio/director-round-1/REVIEW.md`). Preview: `http://127.0.0.1:4335/preview/research`. The existing preview on 4334 was preserved. This review preview has a separate browser storage origin; real saved investigations do not transfer automatically.

The two independent review fixes are resolved: Coverage adapts to pane width and Map arrows explain dependency direction. The six screenshots and review packet were sent in the ChatGPT app to **Create Visual Research Prompt**. Its critique is generating; no external design approval has been received. The main review chat remains the approval authority, subject to the user's final decision.

## Previous component baseline

The existing Next.js/React Studio keeps its three-pane layout and browser-local versioned plan. The refinement adds component hierarchy, semantic status color, progressive disclosure and working review controls. Existing Market styling, drafts, sources and revision safeguards are reused.

## Delivered behavior

| Area             | Change                                                                                                                                                                                                                                               | Main files                                                 |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Outline          | Existing Kibo tree shows selected branches, actual question/source counts, readiness and missing requirements. Child branches and editable questions remain navigable.                                                                               | `outline.tsx`, `presentation.ts`                           |
| Branch editor    | Rich question rows support pointer/keyboard sorting, move/remove controls, expandable notes and wrapped phone text. Methodology, source and validation summaries open their editable sections.                                                       | `branch-editor.tsx`, `question-rows.tsx`, `primitives.tsx` |
| Coverage         | Colored cells reflect actual methodology, source categories, access and validation gaps. Search/status filters keep Planned, Assigned, Retrieved and Evaluated separate.                                                                             | `coverage.tsx`, `presentation.ts`                          |
| Change review    | Red before-values and green additions use the same application rules as Apply. Splits retain their parent. Preview displays proposed values in the editor without saving. Apply, Reject, Undo, Redo and stale-revision protection remain functional. | `proposal-card.tsx`, `copilot.tsx`, `presentation.ts`      |
| Sources          | Source cards open the exact selected source and return to the selected branch. The inspector shows URL/document identity, stored freshness, permissions and assignments. Citation links appear only for existing evidence records.                   | `source-card.tsx`, `sources.tsx`, `app.tsx`                |
| Local operations | Expandable groups show the actual prepared operations and distinguish local planning rules from live research. Resolved proposals and searchable revision checkpoints remain inspectable.                                                            | `copilot.tsx`, `proposal-card.tsx`                         |
| Dependencies     | React Flow distinguishes child relationships from prerequisites, highlights selected paths, validates self/duplicate/circular connections and supports accessible addition/removal controls.                                                         | `plan-map.tsx`                                             |
| Visual system    | Readable headings, contextual icons, neutral surfaces, semantic green/amber/red states, hover/focus feedback, phone touch controls and reduced-motion support.                                                                                       | `research-components.css`                                  |

Component filenames above are under `components/operator/research/studio/`; `presentation.ts` is under `lib/research-studio/`.

## Local verification

- Final production build, strict TypeScript, scoped ESLint and formatting checks pass.

- 22 focused tests cover the local model, source category/access gaps and preview/application agreement: `tests/unit/research-studio.test.ts`, `tests/unit/research-studio-presentation.test.ts`.
- 25 browser interaction checks use a disposable investigation at `http://127.0.0.1:4334`. They cover exact source inspection, Apply/Reject/Undo/Redo, stale proposals, dependency validation, coverage/history filtering, keyboard question sorting, saved notes and responsive layouts.
- Screen sizes checked: 1600×900, 1440×900, 1280×800, 768×1024 and 390×844. Phone question text wraps completely; the page does not overflow horizontally.
- Detailed results: verification record (local evidence omitted from Cloud snapshot: `../reports/research-studio/components/verification.json`). Captures: plan (local evidence omitted from Cloud snapshot: `../reports/research-studio/components/plan-1600.jpg`), change preview (local evidence omitted from Cloud snapshot: `../reports/research-studio/components/plan-diff-1600.jpg`), coverage (local evidence omitted from Cloud snapshot: `../reports/research-studio/components/coverage-1600.jpg`), dependencies (local evidence omitted from Cloud snapshot: `../reports/research-studio/components/map-1600.jpg`), phone questions (local evidence omitted from Cloud snapshot: `../reports/research-studio/components/plan-390.jpg`), phone Copilot (local evidence omitted from Cloud snapshot: `../reports/research-studio/components/copilot-390.jpg`).

The original local preview and its storage were left intact. The separate verification origin contains an explicitly named UI fixture; cross-origin browser data does not transfer automatically. Original migration boundaries remain in [the migration report](RESEARCH_STUDIO_MIGRATION.md).

## Scope and source boundaries

No backend, database migration, authentication integration, live AI provider, retrieval or execution work was added. Sources and evidence shown by the components come from existing local records. Planned and assigned references are not collected or evaluated evidence. Launch retains its existing preflight and unavailable-execution state.

Pattern research: [prompt diff](https://21st.dev/@elements-/components/prompt-diff), [operation disclosure](https://21st.dev/@serafimcloud/components/tool-group/interrupted) and [React Flow connection validation](https://reactflow.dev/examples/interaction/validation). These patterns were adapted using the existing packages and Market design system; no additional dependency was installed.
