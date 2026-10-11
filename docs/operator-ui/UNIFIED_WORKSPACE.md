# Unified business workspace

2026-09-20. The user's instruction, "combine them in one copy the design there", supersedes the separate Business, Brain and Execution navigation documented in KNOWLEDGE_HUB.md. This change combines those three areas for connected businesses; other application features retain their existing pages.

## Direction contract

THESIS: One workspace lets an operator find business knowledge, inspect agent context and open work without changing navigation systems.

OWN-WORLD: Reproduce the composition of the user-pinned Agent AI Knowledge Base reference: the unchanged Operator Desk top navigation and black logo above a white workspace with a pale collections sidebar, restrained neutral typography, compact count chips, initial-based agent markers, thin dividers and grouped resource rows. The Operator Desk logo keeps its original black background on every page. Orange remains a small active-collection marker only. Keep actual business content and existing actions.

STORY: Select a business, browse or search its resources, inspect evidence and agent instructions, then open the related work in the same workspace.

FIRST VIEWPORT: At 1440px, the existing 88px application header stays above a full-width workspace. A 280px collections sidebar frames the grouped resource sheet; the workspace fills the remaining height without an outer icon rail or inset frame. Tabs expose All, Business, Sources, Lessons, Instructions and Work. On phones the existing 70px application header retains its main-navigation menu, collections use their own navigation drawer, and the resource list uses stacked rows. Record details replace the list on narrow screens.

FORM: Code-led implementation against the user's supplied screenshot and https://dribbble.com/shots/25847431-Agent-AI-Knowledge-base. The screenshot is the fidelity reference, not a new invented comp. The screenshot's names, integration providers and example counts are not application data.

FINISH: Desktop and mobile browser evidence, focused checks, an independent Impeccable finishing review, and a documented design system.

## Behavior and boundaries

- The connected app navigation has one Workspace entry. It opens the [operational growth flow](WORKSPACE_FLOW.md) at `/execution`; `/execution?view=threads` is the saved-work browser. `/memory` is the resource browser, and `/brief` redirects there while retaining record and section parameters.
- All resources includes real business records, sources, lessons, instructions and execution records. Counts come from the authorized business data. Unavailable sections show an unavailable state rather than a fabricated zero.
- Search filters resource content. In Work and management views, Enter opens the search results. Collection/type filters retain their scope and search query.
- Work links open the real record in its organic or paid lane. Existing save, review, run, evidence and governance controls are retained. A selected work record collapses the unrelated latest recommendation, unless an explicit run is requested.
- The strategist exposes stored runs and exact evidence snapshots. Other agents remain labeled Defined role; no independent runtime or agent-specific knowledge assignment is invented.
- Existing tenant authorization, review permissions, publication and budget gates are unchanged. UI verification uses synthetic read-only fixtures and starts no model or provider operations.
- Existing knowledge management stays available in the same shell through Manage knowledge.

## Verification

The production build, TypeScript and scoped lint checks passed. Forty knowledge-hub, brief-explorer, execution-thread and execution-workflow unit checks passed. A disposable local fixture verifies resource search, work deep links, record details, focus restoration, agent/run evidence, and desktop/phone navigation. Final capture and preview evidence are recorded with the finishing review and deployment notes.

The finishing reviewer requested one material correction: selected phone work records appeared below excessive browsing controls. The fix moves surrounding context after the record and puts lane, view and app filters in a Browse work disclosure. The same evidence captures were refreshed; the verdict was **ship** for that resolved fix. The reference-composition review found the resource browser faithful. Detector result: no findings.

## Shared navigation correction, 2026-09-20

The user's screenshot identified a regression: entering Workspace replaced the familiar app header and recolored its logo. The request to fix that supersedes the outer icon-rail interpretation of the reference. The implementation now reuses WorkspaceShell's original brand, main navigation, account menu and page search for all connected pages. Only the content below that header is redesigned. Work retains Workspace as the active main-navigation item. The duplicate WorkspaceRail component and its CSS were removed; existing Business/Brain/Work records and actions are unchanged.
