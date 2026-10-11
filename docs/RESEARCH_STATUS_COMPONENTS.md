# Research status and attention components

2026-10-11. Local implementation and verified behavior.

Colour correction (2026-10-11): Activity keeps the existing Market status colours, including expanded requirements: blocked/unavailable red, needs input amber, readiness/success green, running blue and saved information neutral. Removed the local neutral override and emphasized the expanded status without changing the outlined buttons. Build/TypeScript, 25 focused tests and ten desktop/mobile browser check groups pass; measured status contrast is at least 5.27:1. Current colour evidence (local evidence omitted from Cloud snapshot: `../reports/research-status-2026-10-11/button-affordance/README.md`).

Button correction (2026-10-11): all attention actions now share visible outlined button faces, consistent spacing and hover/pressed/selected/disabled feedback. Keyboard focus follows the Activity row as well as the native button. The same port 4388 preview was rebuilt; 103 unit tests and 22 additional browser check groups pass, with twelve before/after pairs across three widths. Current button appearance and evidence (local evidence omitted from Cloud snapshot: `../reports/research-status-2026-10-11/button-affordance/README.md`).

`ResearchStatus` presents a readable semantic label with neutral/emphasized and compact variants. A marker is opt-in. Optional detail is available on hover and keyboard focus; pending feedback uses an actual busy state. Exact status matching keeps labels such as “Not ready” from accidentally receiving success emphasis.

`ResearchAttentionAction` is one accessible button containing the issue, optional count/context, semantic status and contextual action. Its surface/row variants share selected, hover, keyboard focus and pending states. There are no nested controls or decorative navigation arrows. Transitions take 180ms and respect reduced motion.

The later Inspect-button screenshot request adds explicit outlined action labels in Research Activity: 84px/34px minimum dimensions, 8px corners, 13px text, and neutral hover/pressed/focus/disabled states. The native row remains one button, with a compact 32px collapse control when editing. This refinement changes only `research-continuity.css`. The updated production build and ten desktop/phone browser checks (local evidence omitted from Cloud snapshot: `../reports/research-studio/activity-buttons-2026-10-11/verification.json`) pass; the manual design scan reports seven inherited advisories outside the edited rules. Updated preview: `http://localhost:4391/preview/overview`.

| State | Existing Market meaning |
| --- | --- |
| Blocked, Unavailable | Red: genuinely blocked or unavailable |
| Needs input | Amber: missing input or unresolved requirement |
| Ready for review, Configured, Completed | Green: the corresponding recorded readiness or success |
| Running | Blue: active research |
| Saved | Neutral: saved information |

Labels always communicate the state without relying on color. Configured input and saved access assessments do not imply retrieved evidence, completed research or permission granted by the application.

## Integration

- Brief readiness and saved-plan feedback use shared statuses and actual outstanding requirement counts.
- Needs Attention uses whole-row actions with exact source/branch/inline-editor destinations. Staged edits remain unresolved until Save; saving updates the queue and readiness automatically.
- Source inspection, source previews/register, branch outline/editor and Scope share semantic treatments.
- Launch preflight focuses the actual Brief, missing branch question, validation field, population requirement, source access control or Add source fallback. Exact-plan execution remains explicitly unavailable and cannot launch a simulated run.
- Save confirmation and guarded Undo retain the existing version/history behavior. Inspector Undo is rendered inside the modal interaction region; undoing removes the stale reversal action.

## Source files

- [Status component](../components/operator/research/studio/research-status.tsx), [attention component](../components/operator/research/studio/research-attention-action.tsx), [shared styling](../components/operator/research/studio/research-status.css).
- [State and exact-destination mapping](../lib/research-studio/status.ts), [Focused tests](../tests/unit/research-status.test.ts).
- Existing integrations: `primitives.tsx`, `activity-controls.tsx`, `brief-actions.tsx`, `research-continuity.tsx`, `outline.tsx`, `branch-editor.tsx`, `brief-context.tsx`, `sources.tsx`, `protocol.tsx` and `app.tsx` in `components/operator/research/studio/`.

## Verification and limits

The production build, full TypeScript check, scoped lint and eight unit suites with 103 tests passed. Thirty-eight disposable browser check groups passed with no page errors, covering keyboard behavior, exact navigation, Save/Undo/reload, state transitions, all eight status states, contrast, reduced motion, single-action semantics and responsive layouts. Checked action targets remain at least 44px; measured relevant text contrast is at least 5.05:1.

Before/after captures cover seven surfaces at 1440 × 900, 1280 × 800 and 390 × 844. Interaction checks also include 320 × 740. Market colors were reused; the Market captures at 1440 and 390 are byte-identical. The 1280 pair has different file hashes and was compared visually with no observed layout change. Checks and screenshot comparisons (local evidence omitted from Cloud snapshot: `../reports/research-status-2026-10-11/REVIEW-PACKET.md`).

The user stopped the ChatGPT browser review on 2026-10-11. No review message was sent and no external design approval is claimed. The implementation remains browser-local; exact-plan backend execution is unavailable. The final local production preview is `http://localhost:4388/preview/overview`.

The task's temporary servers on ports 4384, 4385, 4386 and 4389 were stopped. Cleanup of three obsolete generated build folders totaling 1,669,686,621 bytes was rejected twice by automatic approval review with “blocked by policy.” Cleanup attempts stopped; no files were deleted. The verified final build and screenshot evidence remain.
