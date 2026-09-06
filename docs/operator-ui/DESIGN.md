# Operator Desk

## Overview continuation, 2026-09-06

Continue the current Overview without changing the reference layout. Use channel-specific marks, restrained text actions, and purpose-built SVG reporting visuals. Do not reintroduce placeholder initials in pastel tiles, generic action-card grids, or decorative icons on every control. Keep the complete metric library expandable and retain a shorter saved watchlist. Coverage and sample values must remain distinct from connected accounts and live reporting. See [OVERVIEW_CONTINUATION.md](OVERVIEW_CONTINUATION.md).

## Current Signalry match, 2026-09-06

The user subsequently requested Signalry's exact metrics and content. The default demo Overview now reproduces the five Marketing Performance metrics, funnel, traffic, channel spend, campaign table, and goal cards. Shared styling uses cool gray, white surfaces, a white active navigation tab, locally hosted Manrope, and restrained chart colors. This supersedes the earlier folder/dark/yellow direction for the default demo and shared shell. Business data services and authenticated Overview are preserved. See [SIGNALRY_MATCH.md](SIGNALRY_MATCH.md) for content boundaries and verification. Earlier sections below record historical decisions.

## Reference redesign, 2026-09-06

The user rejected the first pale sidebar design. The current direction uses Outcrowd Signalry horizontal navigation and panel geometry, BrandBook's dark chart/yellow note contrast, the user's mint/blue/coral layered-folder metrics, and six original SVG assets. Canvas #F6F6F2, ink #202723, action #2B684E, locally hosted Geist, 34px page headings, 13–15px panel corners. Actual screenshots were inspected. See [REFERENCE_REDESIGN.md](REFERENCE_REDESIGN.md) for the current page-by-page reference map, tokens, asset list, and checks. All later sections are historical context, including the old worker assignments and rail/font rules. The current revision uses no advisors or UI/UX skills at the user's explicit request.

Primary journey: open business → resolve evidence review → inspect Measurement limitations → inspect diagnosis → compare eligible proposals → save exact Ledger draft. Missing proposal composition is a backend dependency, never substituted with fictional production evidence.

## Selected direction and calibration

Evaluated a graphite rail with dense operational rows against a light research workspace. Selected the light workspace for sustained evidence reading in daylight: warm neutral navigation, white surfaces, graphite text, deep teal actions, explicit amber/red states. Functional motifs are decision briefs, source inspection, fact/assumption/unknown distinctions and review comparisons.

First application renders: `reports/operator-ui/screenshots/calibration-overview-{1440,768,390}.png`. Critique: metadata too small; brief displaced evidence context. Increased secondary text to 12–13px and tightened the brief to 17px. Parent owns visual acceptance. No authenticated reference products accessed.

## Shared rules (frozen for page workers)

`app/operator.css` owns all visual tokens and shared styling. No worker-specific palette, global stylesheet edits or component-library defaults. Segoe UI interface font (system installed), Arial fallback; no downloaded font license dependency. 4/8/12/16/24/32/48px spacing. 4/6/8px radii. 240px desktop rail, fluid main, 360px evidence inspector. Tablet stacks secondary content; phone uses explicit Menu and stacked review content. 14–16px working text; 12–13px metadata; tabular numbers. No decoration-only animation.

Use `components/operator/primitives.tsx`: PageHeader, StatusBadge, FreshnessLabel, BlockerPanel, EmptyState, ErrorState, ActionAvailability, AsyncJobStatus, ReviewDiff, DataTable. Use `EvidenceInspector` with `EvidenceLink` for all associated evidence. The inspector uses `?evidence=id`, preserves other filters, supports Escape and focus return, and becomes the first readable section on small screens. Native `<dialog>` for blocking confirmations only. Use native labels and field errors, one primary action, explicit pending/success/failure states. Backend success must precede success copy.

Shared composition classes: `op-flow`, `op-panel`, `op-section`, `op-section-heading`, `op-content-grid`, `op-form`, `op-actions`, `op-prose`, `op-meta`, `op-tabs`, `op-definition-pairs`, `op-task-list`, `op-details`, `op-button`, `op-button-secondary`, `op-alert`, `op-feedback`. Do not nest panels around every paragraph. CSS additions go through parent.

## Reference inspection

| Inspected public reference | Useful principle | Our difference |
| --- | --- | --- |
| [Linear redesign article](https://linear.app/now/how-we-redesigned-the-linear-ui), sidebar/header consistency and contrast discussion | Stable navigation and aligned view hierarchy | Business decisions and source evidence replace issue triage |
| [Stripe patterns](https://docs.stripe.com/stripe-apps/patterns), communicating-state and empty-state docs | Show progress honestly, distinguish missing data and recovery | No payment dashboard composition; manual measurement and decision blockers |
| [Ramp vendor approvals](https://support.ramp.com/vendor-approvals/), public policy/separation-of-duties/review descriptions | Review changes with context and explicit consequences | Candidate review, canonical fact confirmation and spending remain separate |
| [Geist introduction](https://vercel.com/geist/introduction) and [interface guidelines](https://vercel.com/design/guidelines) | Native semantics, focus, deep links, tabular data and restrained feedback | Warm neutral/teal palette, sentence-case operational language |
| [WCAG 2.2 quick reference](https://www.w3.org/WAI/WCAG22/quickref/) | Keyboard access, contrast, focus, reflow and status announcements | Targeted browser review, not a certification claim |

## File ownership

- Parent: shell, global tokens, shared components/contracts, routes not delegated, fixtures, package/lock/config, integration, all root state/reports, final review.
- Business worker: `components/operator/business/`, business `brief/`, `reviews/`, `settings/`, and `lib/operator/business-service.ts` only.
- Data worker: existing Measurement route/components/actions; `components/operator/data/` only.
- Decision worker: business `diagnosis/`, `experiments/`; `components/operator/decisions/`; `lib/operator/diagnosis-service.ts` only.
- Fixture worker: `scripts/operator-ui/local-fixture.mjs` only.

Workers do not spawn recursively or run artifact-generating full gates concurrently.
