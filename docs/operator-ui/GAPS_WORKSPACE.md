# Gaps workspace

Implemented locally on 2026-10-04. The supplied mockup governs information hierarchy; the existing Marketing Research browser governs styling. Gaps reuses the Market/Competitors frame, font, controls, neutral surfaces and dividers.

## Behavior

- Open gaps contribute to three compact priority totals. Resolved records remain available through the status filter without inflating those totals.
- Desktop uses a 40/60 queue/detail split. Both panels scroll internally within the available viewport. At widths of 1100px or less, selecting a row opens the existing modal Sheet; closing it returns focus to the originating row.
- Search and priority, status, owner and affected-decision filters live in the URL. Selection updates the detail without a page navigation. Empty results offer a clear-filter action.
- The compact map uses recorded qualitative impact and confidence. Unassessed records are counted separately. Identical positions become counted clusters; clicking cycles through their records. Neighboring marker hit areas do not overlap.
- The detail exposes status, conclusion confidence, impact, owner, record update date, why the gap matters, linked decisions, known information, assumptions, missing evidence, original evidence and the next recommended investigation.
- Decision and evidence controls reuse existing inspectors. Research creation carries the gap reference, description, missing evidence, assumptions, recommendation and canonical decision links into the existing draft workflow. Saved linked questions return as investigations; creating a plan does not prove the answer or resolve the gap.

## Data and evidence

`IntelRecord` remains the shared record model. Optional `gap` metadata and `evidenceQuality` adapt it to this view without adding a second database schema. Missing owners, assessments and provenance remain visibly unknown.

Priority preserves saved blocker designations. When impact, urgency and confidence are assessed, a high-impact, low-confidence gap with missing or conflicting information, an urgent decision and actual decision links is derived as critical. A legacy blocker with no assessments is labelled as a recorded blocker needing assessment.

Evidence relationships are explicit incoming edges. A shared source alone does not establish a link. Original findings, sources, update dates and limitations remain visible. Evidence quality is separate from confidence in understanding the gap.

The sample resolution review requires a specific conclusion, medium/high confidence, explicitly selected dated evidence with an available current source, and acknowledgement that its limitations and missing information were reviewed. Conflicting evidence blocks resolution. Weak, stale, outdated or rejected evidence cannot qualify. Completing research tasks never resolves a gap automatically. Affected decisions still require their own review.

## Verification and limits

The production build, full TypeScript check and scoped lint passed. Forty-one focused offline tests cover the existing Intelligence and Research behavior plus gap relationships, prioritization, resolution guards and idempotent investigation projection.

Twenty-one checks against the local production build passed with zero page or console errors; evidence is in checks.json (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/gaps/checks.json`). Captures cover 1536×960 desktop (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/gaps/desktop.png`), 1672×941 reference viewport (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/gaps/reference.png`), 1024px tablet (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/gaps/tablet.png`) and 390px phone (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/gaps/mobile.png`), with detail drawers. Checks exercise filters, selection, empty states, source/decision navigation, reviewed sample resolution, Research handoff and saved draft round trips, keyboard selection, detail scroll reset and map selection.

Sample gap edits and resolution reset on reload. Saved Research drafts use the existing browser sample store. Connected additions and resolutions open the existing authorized record-review workflow; this redesign introduces no new connected write API or migration. No production record was changed, no research provider was called and nothing was deployed. Rich metadata is only displayed when the existing projection supplies it.

The independent finish and documentation review (local evidence omitted from Cloud snapshot: `../../reports/operator-ui/gaps/review.md`) cleared the reviewed fixes and preserved the incumbent design-system files.

Next manual check: review the desktop and phone layouts with a real saved business gap and its existing authorized evidence-review workflow.
