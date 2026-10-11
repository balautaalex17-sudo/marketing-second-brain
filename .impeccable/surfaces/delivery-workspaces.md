---
version: 1
slug: "delivery-workspaces"
primary_target: "app/(protected)/app/businesses/[businessId]/delivery/page.tsx"
related_targets: ["app/preview/delivery/page.tsx", "components/operator/delivery/workspace.tsx", "components/operator/delivery/details.tsx", "components/operator/delivery/editors.tsx", "components/operator/delivery/navigation.tsx", "app/delivery.css", "lib/delivery/model.ts"]
---

# Create & test and Results & learnings

2026-09-29. Ordinary extension of Operator Desk. Mode: Operate. This record describes the implemented surfaces and final correction evidence. A fresh default agent performed the documenter role using the supplied fallback instructions because the dedicated role was unavailable.

## Direction contract

**Purpose.** Make approved work, execution, measured outcomes and reviewed consequences inspectable within the existing planning cycle. Create & test contains Work, Experiments, Campaigns, Creative and Live. Results & learnings contains Review, Learnings and Decisions. Review is the visible home for result records; there is no separate Results navigation item.

**Preserve.** Keep the OperatorDesk header and black mark, Workspace identity, Context → Research → Strategy sidebar order, separate Agents group, local Manrope family, white surfaces, slate controls, fine dividers and written evidence states. The extension follows the existing product commitment to distinguish approval, persistence and execution.

**Composition.** Begin each page with its job, planning cycle, relevant actions and a compact summary. Search and filters lead into a register, with selected records opening a contextual inspector. Creative also offers an asset grid. The reference jobs govern the information hierarchy; sample numbers, dates and claims remain explicitly illustrative.

**Finish boundary.** This is an extension of the incumbent system. No approved comp, new visual world, generated imagery or new global token system was established. The source brief is [the user task](<C:/Users/cycla/.codex/attachments/e3168c89-eb68-4bb7-bfac-f3b6c941e4a6/Pasted text.txt>). This document compares source and current captures with those stated jobs, without claiming a pixel match to an approved comp.

## Implemented expression

| Page | Observed expression and distinction |
| --- | --- |
| Work | Grouped execution register with linked briefs, ownership, production state and next action. Completed work remains retrievable. |
| Experiments | Register and inspector for the question, design, variants, measurement definitions, guardrails and readiness. Requested and observed execution states remain distinct. |
| Campaigns | Channel register with account, destination, configuration, schedule, budget and exact creative versions. Missing integration or approval requirements remain visible. |
| Creative | Preview grid with a list alternative, asset versions, approval state and placement links. A version's approval does not imply publication, and editing does not revise an existing placement. |
| Live | Operational view derived from the existing execution records, with incidents, observed state, tracking freshness and recorded checks. Stale tracking remains unknown; acknowledging an incident does not resolve it. |
| Review | Outcome register and analytical inspector. Review state, data validity and interpretation are separate dimensions. Defined comparisons show units, percentage-point and relative changes, provenance and limitations. |
| Learnings | Text-led claims with scope, lifecycle, evidence assessment, support, counter-evidence and history. A claim's evidence assessment is separate from its review lifecycle. |
| Decisions | Consequence queue with source evidence, target records, readable current/proposed values, approval and application history. Approval and application have separate states. |

The connected entry point is `/app/businesses/[businessId]/delivery?tab=work`; the labelled sample is `/preview/delivery?tab=work`. The sample banner says its illustrative data is saved only in the browser. Current captures show that sample, not connected business performance.

## Source and preservation evidence

- [Workspace](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/components/operator/delivery/workspace.tsx>) composes the existing IntelligenceWorkspace and shared controls. Cycle, filters, selection and detail state are represented in the URL; closing details restores the originating control or the main region.
- [Navigation](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/components/operator/delivery/navigation.tsx>) supplies the two requested groups and eight destinations. [Intelligence workspace](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/components/operator/intelligence/workspace.tsx>) places them after Strategy and before the preserved Agents group.
- [Inspector](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/components/operator/delivery/details.tsx>) reuses buttons, badges and detail sections. The title stands alone without a redundant Details eyebrow. Measurement names follow the selected snapshot; original experiment context follows the result's delivered version. Provenance, review history and correction history remain inspectable.
- [Editors](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/components/operator/delivery/editors.tsx>) reuse the native dialog and compact form treatment. New drafts use the selected cycle; child campaigns and experiments retain the parent brief's cycle and roadmap origin, including legacy commitment links. Fractional measurements and currency are accepted, while sample sizes and outcome counts use whole-number steps. Errors stay visible within the editing flow.
- [Shared selectors and commands](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/lib/delivery/model.ts>) derive Work, Live and result views from the same records, retain historical plans and append measurement corrections. Readiness follows the execution's parent links to its initiative and checks approval, review requirements and unfinished dependencies before starting. Unknown values are written states, not replacement zeros.
- [Delivery styles](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/app/delivery.css>) extend inherited ink, muted text, divider and focus variables. White registers, pale selection fills, small rounded controls and restrained status colors continue the existing visual language. [Operator styles](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/app/operator.css>) still load local Manrope files under the `Operator` font family.

Observed local hierarchy: page titles are 28px on desktop and 26px on phones; inspector titles are 18px; record names and body text are mainly 12–14px, with supporting labels mainly 11–12px. Summary values use 23px on desktop and 22px on phones. These are surface observations, not additions to the global type ramp.

## Responsive behavior

- Desktop registers use a fixed table layout inside a local overflow container. Long values and status labels can wrap. The contextual inspector is normally 375px wide, becomes 350px at 1200px and below, and grows to 420px at 1800px and above. An explicit expansion action gives details the main content width.
- At 1050px and below, the inspector is a native modal dialog, with a close control, Escape handling, focus containment and focus restoration. Its width is capped at 520px until the phone layout fills the viewport. The expansion control is hidden in this mode.
- At 700px and below, the header stacks, the summary becomes a two-column grid, search takes a full row and filters wrap. Register rows become stacked label/value groups with the original table headings visually hidden. The desktop minimum table width is removed so long content wraps within the phone layout.
- Creative uses three columns on standard desktop, two beside an inspector and four on wide screens. Phones show two compact columns with wrapping metadata. The list alternative remains available.
- Phone inspectors use the full viewport width, a scrollable body and persistent header/action regions. Form fields and variant editors become one column. The scoped reduced-motion rule disables smooth scrolling.

## Captured artifact

The existing review set contains 18 PNGs: each of Work, Experiments, Campaigns, Creative, Live, Review, Learnings and Decisions at 1536px and 390px, plus the inspector at both widths. Files follow `delivery-{page}-{1536,390}.png` and `delivery-inspector-{1536,390}.png` in [the review directory](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/.impeccable/review>).

Representative captures inspected during this documentation pass:

- [Review, desktop](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/.impeccable/review/delivery-review-1536.png>): inherited header/sidebar/Agents, labelled sample banner, compact summary and register with separate validity and review fields.
- [Creative, desktop](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/.impeccable/review/delivery-creative-1536.png>): asset previews, version metadata, written approvals, placement counts and grid/list controls within the same shell.
- [Work, phone](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/.impeccable/review/delivery-work-390.png>): collapsed navigation, stacked header, two-column summary, wrapping filters and readable label/value records.
- [Inspector, phone](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/.impeccable/review/delivery-inspector-390.png>): full-width details, title and close control, distinct review states, labelled comparison, provenance and bottom actions.

Interaction claims above are supported by the component source and the implementation's reported browser verification; still images alone do not establish keyboard behavior or persistence. Development badges visible in some captures are not part of the documented product design.

## Documentation drift and finish disposition

[DESIGN.md](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/DESIGN.md>) and [design.json](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/.impeccable/design.json>) cover the earlier Work baseline and Intelligence extension. Their palette/type coverage and component inventory do not fully describe these delivery surfaces. The single recorded [detector pass](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/.impeccable/review/delivery-design-check.txt>) found zero primary anti-patterns and 14 advisory palette/type notes. The notes remain coverage drift; this pass did not rerun the detector, broaden the palette, rewrite the global type ramp or canonize local exceptions.

The fresh reviewer reported **Ship the implemented scope**, specifically for four corrections: metric labels now follow corrected or historical records; the mobile width conflict is removed and rows wrap; fractional measurements and currency are accepted while counts remain integers; and the redundant Details eyebrow is removed. All four were reported resolved, with no introduced regressions across the 18 captures. That verdict is scoped to those fixes and captures, not a new review of every product or integration requirement.

After that visual review, a functional correction made cycle and roadmap inheritance explicit and added the shared initiative-readiness checks described above. It changed no design or layout. A fresh scoped reviewer found no concrete regressions in that correction. The implementation task reported 61 focused tests, 26 disposable PostgreSQL checks and ten browser scenarios passing cumulatively, with safe launch, roadmap-to-campaign and selected-cycle scenarios rerun after the correction. Affected-file lint, typecheck, documentation validation and the final production build also passed. This documentation pass ran no tests, browser workflow, build or detector. Full implementation details, exact verification and known unrelated baseline failures belong in [DELIVERY_WORKSPACES.md](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/docs/operator-ui/DELIVERY_WORKSPACES.md>).

Hosted database migration, authenticated hosted persistence, provider integration and deployment remain outside the verified local result. No external launch, publishing, outbound message or paid generation is evidenced by these captures.

[PRODUCT.md](<C:/Users/cycla/Documents/ChatGPT/Second Brain/operator-experience-v1/PRODUCT.md>), DESIGN.md and design.json were preserved byte-for-byte during this finish step, verified using SHA-256 before and after the write. Only this surface record was created. Existing palette/type coverage drift and any development-only capture artifacts were not promoted to design-system rules or repaired because this was an ordinary extension with a scoped documentation boundary.
