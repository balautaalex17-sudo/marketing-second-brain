---
version: 1
slug: research-protocol
primary_target: components/operator/research/studio/protocol.tsx
related_targets:
  - components/operator/research/studio/protocol.css
  - components/operator/research/studio/protocol-presets.tsx
---

# Research Protocol inspector

Mode: Operate. Local extension of the existing Market visual system inside `/preview/research/studio`, Brief tab. The current user brief is `C:/Users/cycla/.codex/attachments/40ee7e21-3902-4d70-a4e5-b0ec08d148ac/Pasted text.txt`. The user also requested the same rounded bubble used in Market and Composer and confirmed the entire brief is in scope.

## Direction contract

THESIS: Compose the real research configuration as one compact inspector. Keep four primary choices visible and reveal advanced editing on demand.

OWN-WORLD: Inherit MarketInter, white surfaces, the existing cool neutral borders and charcoal emphasis. Semantic color marks missing scope, invalid dates, conflicts and saved presets. One 12px bordered container groups the panel.

STORY: Read the current approach and scope, change them precisely, disclose advanced controls, and save or restore the actual configuration without losing the objective.

FIRST VIEWPORT: Keep the existing brief editor dominant on the left. A 378px inspector sits on the right with its heading, one preset command, descriptive approach, animated depth, geography and timeframe. Six collapsed sections summarize actual settings below. Editor and inspector stack below 960px.

FORM: A precisely specified local extension, shaped directly under new-work section 3's exemption for narrow requests. No concept seed, generated composition or new visual identity. Signature interaction: the selected depth glides for 200ms; choicebox, searchable scope and calendar reveal on demand, with reduced motion and focus restoration.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Evidence and boundaries

The baseline Brief and Market captures live in `reports/protocol-redesign/before/`. This is a code-led local extension; those captures are incumbent references, not approved compositions. The final local application captures and verification records live in `reports/protocol-redesign/`.

The existing browser-local store and protocol schema own values, autosave and preset persistence. Preserve saved legacy approaches and timeframe labels. No provider calls, backend additions, deployment or external design approval is part of this change. The existing global DESIGN.md and design.json remain authoritative and are preserved.

## Completion evidence, 2026-10-10

The scoped extension is implemented in one rounded Market/Composer-style bubble. All four requested controls, six advanced disclosures and six preset operations use the existing protocol/store. The calendar uses a compact month and viewport placement; dates, legacy approaches and objectives remain preserved. No dependency or global design-system file changed.

Final production-preview evidence: [88 browser checks and 13 screenshots](../../reports/protocol-redesign/verification.json), [31 focused tests](../../reports/protocol-redesign/unit-tests.log), [TypeScript](../../reports/protocol-redesign/typecheck.log), [changed-file lint](../../reports/protocol-redesign/lint-changed.log) and [production build](../../reports/protocol-redesign/build.log) pass. [Eight protected source files](../../reports/protocol-redesign/preserved-surfaces.json) remain identical. Full repository lint retains its pre-existing failure; detector advisories are recorded without global token repair.

Fresh finish review returned SHIP using a default subagent because the named reviewer role was unavailable. This does not confer external design approval. Browser-local persistence is verified; hosted/backend/provider execution and deployment remain unverified. [Handoff, source provenance, captures and limits](../../reports/protocol-redesign/HANDOFF.md).
