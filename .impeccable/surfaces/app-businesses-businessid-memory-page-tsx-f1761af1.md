---
version: 1
slug: "app-businesses-businessid-memory-page-tsx-f1761af1"
primary_target: "app/(protected)/app/businesses/[businessId]/memory/page.tsx"
related_targets: ["components/operator/intelligence/workspace.tsx","app/intelligence.css"]
---

# Workspace intelligence

2026-09-30 layout refinement: three main areas with 3/5/3 primary tasks; supporting Research, Knowledge, Direction, Production and Performance views remain contextual. Default modern entry opens Research; assumptions still require explicit evidence review to enter Knowledge. Preserve the existing white sheet and graphite/slate identity. Research metrics and agent roles use disclosures. Desktop/mobile review repaired workspace identity and mobile search overlap; all eight delivery views and older Evidence links remain reachable. Verification and original browser-capture provenance are in `docs/operator-ui/WORKSPACE_ORGANIZATION.md` and `reports/operator-ui/intuitive-layout/`.

2026-09-30 refinement: merge Evidence into Knowledge navigation using Reviewed claims and Evidence library views. Preserve the incumbent white sheet, slate controls, sidebar and inspector. Keep observations visibly distinct from validated claims, expose exact linked evidence inline, retain source/date/limitation and relationship labels, and hide view/filter controls while an explicit phone inspector is open. Assumptions retain confidence and explicit validation before moving into reviewed claims. Legacy Evidence URLs and connected review routes remain available.

2026-09-25. Operate mode. Implement the five user-supplied OperatorDesk references inside the existing application. The connected workspace uses saved, authorized business data. A separate sample preview demonstrates populated frontend states without touching business records.

## Direction contract

THESIS: Make business context inspectable: sources, knowledge, assumptions, relationships and unanswered questions share one navigation and selection system.

OWN-WORLD: Inherit OperatorDesk's black mark and locally hosted Manrope. White sheets, pale gray navigation, graphite text, thin separators and small muted semantic accents follow the supplied references.

STORY: An operator finds a claim, checks its evidence, understands the decisions it affects and identifies the next question to resolve.

FIRST VIEWPORT: Preserve the app header. A 248px sidebar holds Context & reasoning and its five children, other workspace destinations, then Agents. The main sheet holds a compact title, controls and list; a 350px inspector shows the selected record. Graph gets the available canvas. Gaps uses grouped editorial rows.

FORM: Precisely specified reference synthesis, code-led. No concept seed applies: the user explicitly pinned the five structures. The signature interaction is selecting a node to reveal its evidence and fade unrelated relationships without moving the camera.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Implementation plan

1. Define typed view data and adapt existing saved business records without inferring confidence or relationships.
2. Build shared navigation, tabs, filters, inspector, forms and status treatments.
3. Implement Sources, Knowledge, Assumptions, Graph and Gaps; retain existing authorized forms for connected edits.
4. Verify disposable preview interactions, keyboard navigation, desktop/mobile layouts, type checking and affected regressions.

## Boundaries

Sample records are illustrative, not claims about Nexas Work. Preview changes are session-only. No connector is activated, no message is sent, and no experiment is launched. Connected actions reuse existing governed workflows. Missing confidence, relationships, dates and provider capabilities remain explicitly unknown.
